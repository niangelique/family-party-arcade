'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { supabaseBrowser } from '@/lib/supabase/client';
import type { PartyHydratedState } from '@/lib/types';

interface UsePartySyncOptions {
  roomCode: string;
  presenceKey?: string;
  presenceMeta?: { role: 'host' | 'projector' | 'participant'; name?: string };
}

export function usePartySync({ roomCode, presenceKey, presenceMeta }: UsePartySyncOptions) {
  const [state, setState] = useState<PartyHydratedState | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [clockOffsetMs, setClockOffsetMs] = useState(0);
  const [onlineIds, setOnlineIds] = useState<Set<string>>(new Set());
  const [connectionStatus, setConnectionStatus] = useState<'connected' | 'reconnecting' | 'offline'>('connected');
  const fetchingRef = useRef(false);
  const fallbackKeyRef = useRef<string>('');

  const refresh = useCallback(async () => {
    if (!roomCode || fetchingRef.current) return;
    fetchingRef.current = true;
    try {
      const res = await fetch(`/api/party/${encodeURIComponent(roomCode)}/state`, { cache: 'no-store' });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || 'Party not found.');
      }
      const data: PartyHydratedState = await res.json();
      setClockOffsetMs(data.serverNow - Date.now());
      setState(data);
      setError(null);
    } catch (err: any) {
      setError(err.message || 'Unable to connect to the party.');
    } finally {
      setLoading(false);
      fetchingRef.current = false;
    }
  }, [roomCode]);

  useEffect(() => {
    if (!roomCode) {
      setLoading(false);
      return;
    }
    refresh();
  }, [roomCode, refresh]);

  const effectivePresenceKey = presenceKey || state?.me?.participant?.id || fallbackKeyRef.current;

  useEffect(() => {
    if (!fallbackKeyRef.current) {
      fallbackKeyRef.current = `anon-${Math.random().toString(36).slice(2, 10)}`;
    }
  }, []);

  useEffect(() => {
    if (!state?.party.id) return;
    const partyId = state.party.id;

    const channel = supabaseBrowser.channel(`party:${partyId}`, {
      config: { presence: { key: effectivePresenceKey || fallbackKeyRef.current } },
    });

    const tables = [
      'parties',
      'participants',
      'game_sessions',
      'game_rounds',
      'scores',
      'raffle_entries',
      'raffle_winners',
      'party_events',
    ];

    tables.forEach((table) => {
      const filter = table === 'parties' ? `id=eq.${partyId}` : `party_id=eq.${partyId}`;
      channel.on('postgres_changes', { event: '*', schema: 'public', table, filter }, () => {
        refresh();
      });
    });

    channel.on('broadcast', { event: 'sync' }, () => refresh());

    channel.on('presence', { event: 'sync' }, () => {
      const presenceState = channel.presenceState();
      const ids = new Set<string>();
      Object.entries(presenceState).forEach(([key, metas]: [string, any]) => {
        if (metas?.some((m: any) => m.role === 'participant')) ids.add(key);
      });
      setOnlineIds(ids);
    });

    channel.subscribe(async (status) => {
      if (status === 'SUBSCRIBED') {
        setConnectionStatus('connected');
        if (presenceMeta) {
          await channel.track(presenceMeta);
        }
        refresh();
      } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
        setConnectionStatus('reconnecting');
      } else if (status === 'CLOSED') {
        setConnectionStatus('offline');
      }
    });

    const poll = setInterval(() => {
      refresh();
    }, 6000);

    const handleOnline = () => {
      setConnectionStatus('connected');
      refresh();
    };
    const handleOffline = () => setConnectionStatus('offline');

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      clearInterval(poll);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      supabaseBrowser.removeChannel(channel);
    };
  }, [state?.party.id, effectivePresenceKey, refresh]);

  return { state, loading, error, clockOffsetMs, onlineIds, connectionStatus, refresh };
}
