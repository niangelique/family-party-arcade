import { NextResponse } from 'next/server';
import { randomInt } from 'crypto';
import { createAdminClient } from '@/lib/supabase/server';
import { evaluateDoNotCopy } from '@/lib/game-logic';

export async function POST(req: Request) {
  const body = await req.json();
  const { action, partyId } = body;
  const supabase = createAdminClient();

  if (action === 'start_round') {
    const question = String(body.question || 'Do NOT pick the same hand as the Host!').trim();
    const choices: string[] = Array.isArray(body.choices) && body.choices.length >= 2
      ? body.choices.map((c: string) => String(c).trim()).filter(Boolean)
      : ['ROCK', 'PAPER', 'SCISSORS'];
    const timeLimit = Math.max(5, Math.min(120, Number(body.timeLimit) || 15));
    const points = Math.max(1, Number(body.points) || 1);
    const totalRounds = Math.max(1, Number(body.totalRounds) || 5);

    const hostAnswer = body.randomizeHostAnswer
      ? choices[randomInt(0, choices.length)]
      : String(body.hostAnswer || '').trim();

    if (!choices.includes(hostAnswer)) {
      return NextResponse.json({ error: 'Host must select a valid secret answer first.' }, { status: 400 });
    }

    const { data: party } = await supabase.from('parties').select('*').eq('id', partyId).single();
    if (!party) return NextResponse.json({ error: 'Party not found.' }, { status: 404 });

    let sessionId = party.active_session_id;
    let roundNumber = 1;

    if (sessionId && party.current_game === 'do_not_copy') {
      const { data: sess } = await supabase.from('game_sessions').select('*').eq('id', sessionId).maybeSingle();
      if (sess && sess.status !== 'finished') {
        roundNumber = (sess.current_round_number || 0) + 1;
        await supabase.from('game_sessions').update({ current_round_number: roundNumber, status: 'active' }).eq('id', sessionId);
      } else {
        sessionId = null;
      }
    }

    if (!sessionId) {
      const { data: newSess } = await supabase
        .from('game_sessions')
        .insert({
          party_id: partyId,
          game_type: 'do_not_copy',
          status: 'active',
          current_round_number: 1,
          config: { totalRounds, timeLimit, points, choices },
        })
        .select('*')
        .single();
      if (!newSess) return NextResponse.json({ error: 'Could not start game session.' }, { status: 500 });
      sessionId = newSess.id;
    }

    const endsAt = new Date(Date.now() + timeLimit * 1000).toISOString();

    const { data: round, error } = await supabase
      .from('game_rounds')
      .insert({
        session_id: sessionId,
        party_id: partyId,
        round_number: roundNumber,
        game_type: 'do_not_copy',
        status: 'active',
        duration_seconds: timeLimit,
        ends_at: endsAt,
        public_payload: { question, choices, totalRounds, points },
      })
      .select('*')
      .single();

    if (error || !round) return NextResponse.json({ error: error?.message || 'Could not create round.' }, { status: 500 });

    await supabase.from('round_secrets').insert({
      round_id: round.id,
      secret_payload: { hostAnswer, points },
    });

    await supabase
      .from('parties')
      .update({ status: 'ongoing', current_game: 'do_not_copy', active_session_id: sessionId, show_leaderboard: false })
      .eq('id', partyId);

    return NextResponse.json({ round });
  }

  if (action === 'pause_round' || action === 'resume_round') {
    const { data: round } = await supabase.from('game_rounds').select('*').eq('id', body.roundId).single();
    if (!round) return NextResponse.json({ error: 'Round not found.' }, { status: 404 });

    if (action === 'pause_round' && round.status === 'active' && round.ends_at) {
      const remaining = Math.max(1000, new Date(round.ends_at).getTime() - Date.now());
      await supabase.from('game_rounds').update({ status: 'paused', remaining_ms_on_pause: remaining }).eq('id', round.id);
    } else if (action === 'resume_round' && round.status === 'paused') {
      const newEndsAt = new Date(Date.now() + (round.remaining_ms_on_pause || 5000)).toISOString();
      await supabase.from('game_rounds').update({ status: 'active', ends_at: newEndsAt, remaining_ms_on_pause: null }).eq('id', round.id);
    }
    return NextResponse.json({ ok: true });
  }

  if (action === 'reveal_round') {
    const { roundId } = body;
    const { data: round } = await supabase.from('game_rounds').select('*').eq('id', roundId).single();
    if (!round) return NextResponse.json({ error: 'Round not found.' }, { status: 404 });
    if (round.status === 'revealed') return NextResponse.json({ ok: true, alreadyRevealed: true });

    const { data: secretRow } = await supabase.from('round_secrets').select('secret_payload').eq('round_id', roundId).single();
    if (!secretRow) return NextResponse.json({ error: 'Round secret missing.' }, { status: 500 });
    const { hostAnswer, points } = secretRow.secret_payload;

    const { data: answers } = await supabase.from('answers').select('*').eq('round_id', roundId);

    let survivors = 0;
    let copied = 0;
    for (const ans of answers || []) {
      const result = evaluateDoNotCopy(ans.submitted_value, hostAnswer, points);
      if (result.isCorrect) survivors++; else copied++;

      await supabase
        .from('answers')
        .update({ is_correct: result.isCorrect, points_awarded: result.pointsAwarded })
        .eq('id', ans.id);

      if (result.pointsAwarded > 0) {
        await supabase.from('scores').upsert(
          {
            party_id: round.party_id,
            participant_id: ans.participant_id,
            round_id: round.id,
            game_type: 'do_not_copy',
            points: result.pointsAwarded,
          },
          { onConflict: 'round_id,participant_id' }
        );
      }
    }

    await supabase
      .from('game_rounds')
      .update({
        status: 'revealed',
        revealed_payload: { hostAnswer, survivors, copied },
      })
      .eq('id', roundId);

    return NextResponse.json({ ok: true, hostAnswer, survivors, copied });
  }

  return NextResponse.json({ error: 'Unknown action.' }, { status: 400 });
}
