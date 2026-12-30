import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import { generateRoomCode } from '@/lib/game-logic';

export const dynamic = 'force-dynamic';

export async function GET() {
  const supabase = createAdminClient();
  const { data } = await supabase
    .from('parties')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(10);
  return NextResponse.json({ parties: data || [] });
}

export async function POST(req: Request) {
  const supabase = createAdminClient();
  const { title } = await req.json().catch(() => ({}));
  const roomCode = generateRoomCode();

  const { data: party, error } = await supabase
    .from('parties')
    .insert({
      room_code: roomCode,
      title: (title || 'Family Reunion Arcade').trim().slice(0, 60),
      status: 'lobby',
      current_game: 'none',
    })
    .select('*')
    .single();

  if (error || !party) return NextResponse.json({ error: error?.message || 'Failed to create party.' }, { status: 500 });

  await supabase.from('party_events').insert({
    party_id: party.id,
    event_type: 'party_created',
    message: `Party created! Room code: ${roomCode}`,
  });

  return NextResponse.json({ party });
}
