import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import { evaluateGuessTheSong, shuffleArray } from '@/lib/game-logic';

export async function POST(req: Request) {
  const body = await req.json();
  const { action, partyId } = body;
  const supabase = createAdminClient();

  if (action === 'start_session') {
    const { filters = {}, questions = 8, timeLimit = 25, points = 1, format = 'multiple_choice', allowRepeats = false, maxReplays = 3 } = body;

    let query = supabase.from('songs').select('*');
    if (filters.genre && filters.genre !== 'ALL') query = query.eq('genre', filters.genre);
    if (filters.language && filters.language !== 'ALL') query = query.eq('language', filters.language);
    if (filters.difficulty && filters.difficulty !== 'ALL') query = query.eq('difficulty', filters.difficulty);
    if (filters.yearFrom) query = query.gte('release_year', Number(filters.yearFrom));
    if (filters.yearTo) query = query.lte('release_year', Number(filters.yearTo));

    const { data: matchingSongs } = await query;
    if (!matchingSongs || matchingSongs.length === 0) {
      return NextResponse.json(
        { error: 'No songs matched those filters! Loosen your filters or add songs below.' },
        { status: 400 }
      );
    }

    const shuffled = shuffleArray(matchingSongs);
    const playlistIds: string[] = [];
    if (allowRepeats) {
      for (let i = 0; i < questions; i++) playlistIds.push(shuffled[i % shuffled.length].id);
    } else {
      playlistIds.push(...shuffled.slice(0, questions).map((s) => s.id));
    }

    const { data: session } = await supabase
      .from('game_sessions')
      .insert({
        party_id: partyId,
        game_type: 'guess_the_song',
        status: 'active',
        current_round_number: 0,
        config: { playlistIds, totalQuestions: playlistIds.length, timeLimit, points, format, maxReplays },
      })
      .select('*')
      .single();

    if (!session) return NextResponse.json({ error: 'Could not start song session.' }, { status: 500 });

    await supabase
      .from('parties')
      .update({ status: 'ongoing', current_game: 'guess_the_song', active_session_id: session.id, show_leaderboard: false })
      .eq('id', partyId);

    return NextResponse.json({ session, totalQuestions: playlistIds.length });
  }

  if (action === 'next_question') {
    const { data: party } = await supabase.from('parties').select('*').eq('id', partyId).single();
    if (!party?.active_session_id) return NextResponse.json({ error: 'Click Build Playlist first!' }, { status: 400 });

    const { data: session } = await supabase.from('game_sessions').select('*').eq('id', party.active_session_id).single();
    if (!session) return NextResponse.json({ error: 'Click Build Playlist first!' }, { status: 400 });

    const { playlistIds, timeLimit, points, format, maxReplays } = session.config;
    const nextIdx = session.current_round_number;
    if (nextIdx >= playlistIds.length) {
      await supabase.from('game_sessions').update({ status: 'finished', ended_at: new Date().toISOString() }).eq('id', session.id);
      return NextResponse.json({ finished: true });
    }

    const targetId = playlistIds[nextIdx];
    const { data: allSongs } = await supabase.from('songs').select('*');
    const song = (allSongs || []).find((s) => s.id === targetId);
    if (!song) return NextResponse.json({ error: 'Song missing from database.' }, { status: 404 });

    let options: string[] = [];
    if (format === 'multiple_choice') {
      const distractors = shuffleArray((allSongs || []).filter((s) => s.id !== song.id))
        .slice(0, 3)
        .map((s) => s.title);
      while (distractors.length < 3) distractors.push(`Mystery Track #${distractors.length + 1}`);
      options = shuffleArray([song.title, ...distractors]);
    }

    const endsAt = new Date(Date.now() + timeLimit * 1000).toISOString();
    const roundNumber = nextIdx + 1;

    const { data: round } = await supabase
      .from('game_rounds')
      .insert({
        session_id: session.id,
        party_id: partyId,
        round_number: roundNumber,
        game_type: 'guess_the_song',
        status: 'active',
        duration_seconds: timeLimit,
        ends_at: endsAt,
        public_payload: {
          question: 'What is the title of this song?',
          format,
          options,
          totalQuestions: playlistIds.length,
          points,
          audioUrl: song.audio_url,
          clipDuration: song.clip_duration,
          maxReplays,
          clues: {
            lyrics: song.lyrics_clue,
            artistHint: song.artist_hint,
            yearHint: `${Math.floor(song.release_year / 10) * 10}s • ${song.genre}`,
            extra: song.extra_hint,
          },
        },
      })
      .select('*')
      .single();

    if (!round) return NextResponse.json({ error: 'Could not create song round.' }, { status: 500 });

    await supabase.from('round_secrets').insert({
      round_id: round.id,
      secret_payload: {
        format,
        correctTitle: song.title,
        correctArtist: song.artist,
        releaseYear: song.release_year,
        points,
        acceptArtist: false,
      },
    });

    await supabase.from('game_sessions').update({ current_round_number: roundNumber }).eq('id', session.id);
    return NextResponse.json({ round });
  }

  if (action === 'reveal_question') {
    const { roundId } = body;
    const { data: round } = await supabase.from('game_rounds').select('*').eq('id', roundId).single();
    if (!round || round.status === 'revealed') return NextResponse.json({ ok: true });

    const { data: secretRow } = await supabase.from('round_secrets').select('secret_payload').eq('round_id', roundId).single();
    if (!secretRow) return NextResponse.json({ error: 'Round secret missing.' }, { status: 500 });
    const secret = secretRow.secret_payload;
    const { data: answers } = await supabase.from('answers').select('*').eq('round_id', roundId);

    let correctCount = 0;
    for (const ans of answers || []) {
      const result = evaluateGuessTheSong(ans.submitted_value, secret, secret.points);
      if (result.isCorrect) correctCount++;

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
            game_type: 'guess_the_song',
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
        revealed_payload: {
          correctTitle: secret.correctTitle,
          correctArtist: secret.correctArtist,
          releaseYear: secret.releaseYear,
          correctCount,
          totalCount: (answers || []).length,
        },
      })
      .eq('id', roundId);

    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: 'Unknown GTS action.' }, { status: 400 });
}
