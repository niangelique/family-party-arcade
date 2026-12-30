import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';

export async function PATCH(req: Request, { params }: { params: { partyId: string } }) {
  const { partyId } = params;
  const body = await req.json();
  const supabase = createAdminClient();

  if (body.action === 'reset_scores') {
    await supabase.from('scores').delete().eq('party_id', partyId);
    await supabase.from('party_events').insert({
      party_id: partyId,
      event_type: 'scores_reset',
      message: 'Host reset all party scores.',
    });
    return NextResponse.json({ ok: true });
  }

  const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (body.status) updates.status = body.status;
  if (body.current_game !== undefined) updates.current_game = body.current_game;
  if (body.show_leaderboard !== undefined) updates.show_leaderboard = body.show_leaderboard;
  if (body.audio_muted !== undefined) updates.audio_muted = body.audio_muted;

  const { data: party, error } = await supabase
    .from('parties')
    .update(updates)
    .eq('id', partyId)
    .select('*')
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  if (body.eventMessage) {
    await supabase.from('party_events').insert({
      party_id: partyId,
      event_type: 'host_action',
      message: body.eventMessage,
    });
  }

  return NextResponse.json({ party });
}
