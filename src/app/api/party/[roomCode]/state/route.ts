import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import { getParticipantSession } from '@/lib/auth';
import { computeLeaderboard } from '@/lib/game-logic';

export const dynamic = 'force-dynamic';

export async function GET(_req: Request, { params }: { params: { roomCode: string } }) {
  const { roomCode } = params;
  const supabase = createAdminClient();
  const code = roomCode.toUpperCase();

  const { data: party, error } = await supabase
    .from('parties')
    .select('*')
    .eq('room_code', code)
    .maybeSingle();

  if (error || !party) {
    return NextResponse.json({ error: 'Party room not found. Check the room code!' }, { status: 404 });
  }

  const [participantsRes, scoresRes, roundsRes, raffleEntriesRes, raffleWinnersRes, eventsRes, sessionRes] =
    await Promise.all([
      supabase.from('participants').select('*').eq('party_id', party.id).order('joined_at', { ascending: true }),
      supabase.from('scores').select('participant_id, game_type, points').eq('party_id', party.id),
      supabase.from('game_rounds').select('*').eq('party_id', party.id).order('created_at', { ascending: false }).limit(1),
      supabase.from('raffle_entries').select('*').eq('party_id', party.id).eq('is_active', true).order('created_at', { ascending: true }),
      supabase.from('raffle_winners').select('*').eq('party_id', party.id).order('drawn_at', { ascending: false }).limit(20),
      supabase.from('party_events').select('*').eq('party_id', party.id).order('created_at', { ascending: false }).limit(25),
      party.active_session_id
        ? supabase.from('game_sessions').select('*').eq('id', party.active_session_id).maybeSingle()
        : Promise.resolve({ data: null }),
    ]);

  const participants = participantsRes.data || [];
  let currentRound = roundsRes.data?.[0] || null;

  if (currentRound && currentRound.status === 'active' && currentRound.ends_at) {
    if (Date.now() > new Date(currentRound.ends_at).getTime()) {
      const { data: locked } = await supabase
        .from('game_rounds')
        .update({ status: 'locked' })
        .eq('id', currentRound.id)
        .eq('status', 'active')
        .select('*')
        .maybeSingle();
      if (locked) currentRound = locked;
    }
  }

  let roundStats: { totalSubmissions: number; distribution?: Record<string, number> } | undefined;
  if (currentRound) {
    const { data: roundAnswers } = await supabase
      .from('answers')
      .select('submitted_value')
      .eq('round_id', currentRound.id);
    const totalSubmissions = roundAnswers?.length || 0;
    const distribution: Record<string, number> = {};
    if (currentRound.status === 'revealed') {
      (roundAnswers || []).forEach((a) => {
        distribution[a.submitted_value] = (distribution[a.submitted_value] || 0) + 1;
      });
    }
    roundStats = { totalSubmissions, ...(currentRound.status === 'revealed' ? { distribution } : {}) };
  }

  const pSession = await getParticipantSession();
  let me = null;
  if (pSession && pSession.partyId === party.id) {
    const myParticipant = participants.find((p) => p.id === pSession.participantId);
    if (myParticipant) {
      let myAnswer = null;
      if (currentRound) {
        const { data: ans } = await supabase
          .from('answers')
          .select('submitted_value, is_correct, points_awarded')
          .eq('round_id', currentRound.id)
          .eq('participant_id', myParticipant.id)
          .maybeSingle();
        myAnswer = ans;
      }
      me = { participant: myParticipant, myAnswer };
    }
  }

  return NextResponse.json({
    serverNow: Date.now(),
    party,
    participants,
    activeSession: sessionRes.data || null,
    currentRound,
    leaderboard: computeLeaderboard(participants, scoresRes.data || []),
    raffleEntries: raffleEntriesRes.data || [],
    raffleWinners: raffleWinnersRes.data || [],
    recentEvents: eventsRes.data || [],
    me,
    roundStats,
  });
}
