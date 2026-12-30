import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import { getParticipantSession } from '@/lib/auth';

export async function POST(req: Request) {
  const session = await getParticipantSession();
  if (!session) {
    return NextResponse.json({ error: 'Please rejoin the party first.' }, { status: 401 });
  }

  const { roundId, submittedValue } = await req.json().catch(() => ({}));
  const cleanVal = String(submittedValue || '').trim().slice(0, 140);
  if (!roundId || !cleanVal) {
    return NextResponse.json({ error: 'Answer cannot be empty.' }, { status: 400 });
  }

  const supabase = createAdminClient();
  const { data: round } = await supabase
    .from('game_rounds')
    .select('*')
    .eq('id', roundId)
    .eq('party_id', session.partyId)
    .maybeSingle();

  if (!round) return NextResponse.json({ error: 'Round not found.' }, { status: 404 });
  if (round.status !== 'active') {
    return NextResponse.json({ error: 'Time is up! Answers are locked for this round.' }, { status: 409 });
  }

  if (round.ends_at && Date.now() > new Date(round.ends_at).getTime() + 1200) {
    await supabase.from('game_rounds').update({ status: 'locked' }).eq('id', round.id);
    return NextResponse.json({ error: 'Timer expired just before your answer arrived!' }, { status: 409 });
  }

  const { data: inserted, error } = await supabase
    .from('answers')
    .insert({
      party_id: session.partyId,
      round_id: round.id,
      participant_id: session.participantId,
      submitted_value: cleanVal,
    })
    .select('submitted_value, submitted_at')
    .single();

  if (error) {
    if (error.code === '23505') {
      return NextResponse.json({ error: 'You already locked in your answer for this round!' }, { status: 409 });
    }
    return NextResponse.json({ error: 'Could not save your answer.' }, { status: 500 });
  }

  return NextResponse.json({ ok: true, answer: inserted });
}
