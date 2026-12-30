import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import { getParticipantSession, setParticipantSessionCookie } from '@/lib/auth';

export async function POST(req: Request) {
  const { roomCode, displayName } = await req.json().catch(() => ({}));
  const cleanCode = String(roomCode || '').trim().toUpperCase();
  const cleanName = String(displayName || '').trim().slice(0, 28);

  if (!cleanCode || cleanName.length < 1) {
    return NextResponse.json({ error: 'Please enter both a room code and your name.' }, { status: 400 });
  }

  const supabase = createAdminClient();
  const { data: party } = await supabase
    .from('parties')
    .select('*')
    .eq('room_code', cleanCode)
    .maybeSingle();

  if (!party) {
    return NextResponse.json({ error: 'No party found with that room code.' }, { status: 404 });
  }
  if (party.status === 'finished') {
    return NextResponse.json({ error: 'This party has already ended!' }, { status: 400 });
  }

  const existing = await getParticipantSession();
  if (existing && existing.partyId === party.id) {
    const { data: found } = await supabase
      .from('participants')
      .update({ display_name: cleanName, is_connected: true, last_seen_at: new Date().toISOString() })
      .eq('id', existing.participantId)
      .select('*')
      .maybeSingle();

    if (found) {
      return NextResponse.json({ participant: found, roomCode: party.room_code });
    }
  }

  const { data: participant, error } = await supabase
    .from('participants')
    .insert({
      party_id: party.id,
      display_name: cleanName,
      avatar_seed: Math.floor(Math.random() * 1000),
    })
    .select('*')
    .single();

  if (error || !participant) return NextResponse.json({ error: 'Could not join party. Try again.' }, { status: 500 });

  await supabase.from('party_events').insert({
    party_id: party.id,
    event_type: 'participant_joined',
    message: `${cleanName} joined the party!`,
  });

  await setParticipantSessionCookie(participant.id, party.id, party.room_code);
  return NextResponse.json({ participant, roomCode: party.room_code });
}
