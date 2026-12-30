import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import { buildRaffleRace, DUCK_COLORS } from '@/lib/game-logic';

export async function POST(req: Request) {
  const body = await req.json();
  const { action, partyId } = body;
  const supabase = createAdminClient();

  if (action === 'add_entry') {
    const name = String(body.displayName || '').trim().slice(0, 40);
    if (!name) return NextResponse.json({ error: 'Name required.' }, { status: 400 });
    const color = DUCK_COLORS[Math.floor(Math.random() * DUCK_COLORS.length)];
    const { data } = await supabase
      .from('raffle_entries')
      .insert({ party_id: partyId, display_name: name, avatar_color: color })
      .select('*')
      .single();
    return NextResponse.json({ entry: data });
  }

  if (action === 'bulk_import') {
    const names: string[] = String(body.rawText || '')
      .split(/\r?\n|,/)
      .map((s) => s.trim().slice(0, 40))
      .filter(Boolean);
    if (!names.length) return NextResponse.json({ error: 'No names provided.' }, { status: 400 });
    const rows = names.map((display_name, idx) => ({
      party_id: partyId,
      display_name,
      avatar_color: DUCK_COLORS[idx % DUCK_COLORS.length],
    }));
    await supabase.from('raffle_entries').insert(rows);
    return NextResponse.json({ imported: rows.length });
  }

  if (action === 'edit_entry') {
    const clean = String(body.displayName || '').trim().slice(0, 40);
    if (!clean) return NextResponse.json({ error: 'Name cannot be empty.' }, { status: 400 });
    await supabase.from('raffle_entries').update({ display_name: clean }).eq('id', body.entryId);
    return NextResponse.json({ ok: true });
  }

  if (action === 'remove_entry') {
    await supabase.from('raffle_entries').delete().eq('id', body.entryId);
    return NextResponse.json({ ok: true });
  }

  if (action === 'start_race') {
    const useAllParticipants = Boolean(body.useAllParticipants);
    const excludePreviousWinners = Boolean(body.excludePreviousWinners);

    let pool: { id: string; display_name: string; avatar_color: string }[] = [];
    if (useAllParticipants) {
      const { data: players } = await supabase.from('participants').select('*').eq('party_id', partyId);
      pool = (players || []).map((p, idx) => ({
        id: p.id,
        display_name: p.display_name,
        avatar_color: DUCK_COLORS[idx % DUCK_COLORS.length],
      }));
    } else {
      const { data: entries } = await supabase
        .from('raffle_entries')
        .select('*')
        .eq('party_id', partyId)
        .eq('is_active', true);
      pool = entries || [];
    }

    if (excludePreviousWinners) {
      const { data: past } = await supabase.from('raffle_winners').select('winner_name').eq('party_id', partyId);
      const pastSet = new Set((past || []).map((w) => w.winner_name));
      const filtered = pool.filter((e) => !pastSet.has(e.display_name));
      if (filtered.length > 0) pool = filtered;
    }

    if (pool.length < 2) {
      return NextResponse.json({ error: 'Need at least 2 racers to start the Duck Derby!' }, { status: 400 });
    }

    const { winner, raceData } = buildRaffleRace(pool);

    const { data: winnerRow, error } = await supabase
      .from('raffle_winners')
      .insert({
        party_id: partyId,
        entry_id: useAllParticipants ? null : winner.id,
        winner_name: winner.display_name,
        avatar_color: winner.avatar_color,
        race_data: raceData,
      })
      .select('*')
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    await supabase
      .from('parties')
      .update({ status: 'ongoing', current_game: 'raffle', show_leaderboard: false })
      .eq('id', partyId);

    await supabase.from('party_events').insert({
      party_id: partyId,
      event_type: 'raffle_started',
      message: `Raffle Race started with ${pool.length} racers!`,
    });

    return NextResponse.json({ winner: winnerRow });
  }

  return NextResponse.json({ error: 'Unknown raffle action.' }, { status: 400 });
}
