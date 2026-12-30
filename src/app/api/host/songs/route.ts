import { NextResponse } from 'next/server';
import { randomUUID } from 'crypto';
import { createAdminClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export async function GET() {
  const supabase = createAdminClient();
  const { data } = await supabase.from('songs').select('*').order('created_at', { ascending: false });
  return NextResponse.json({ songs: data || [] });
}

export async function POST(req: Request) {
  const supabase = createAdminClient();
  const contentType = req.headers.get('content-type') || '';

  if (contentType.includes('multipart/form-data')) {
    const formData = await req.formData();
    const file = formData.get('audio') as File | null;
    if (!file) return NextResponse.json({ error: 'No audio file uploaded.' }, { status: 400 });
    const ext = file.name.split('.').pop()?.toLowerCase() || 'mp3';
    const filePath = `clips/${Date.now()}-${randomUUID()}.${ext}`;
    const bytes = new Uint8Array(await file.arrayBuffer());

    const { error } = await supabase.storage.from('song-clips').upload(filePath, bytes, {
      contentType: file.type || 'audio/mpeg',
    });
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    const { data: pub } = supabase.storage.from('song-clips').getPublicUrl(filePath);
    return NextResponse.json({ audioUrl: pub.publicUrl });
  }

  const body = await req.json();

  if (body.action === 'bulk_import' && typeof body.rawLines === 'string') {
    const rows = body.rawLines
      .split(/\r?\n/)
      .map((line: string) => line.trim())
      .filter(Boolean)
      .map((line: string) => {
        const parts = line.split('|').map((p) => p.trim());
        return {
          title: parts[0] || 'Untitled',
          artist: parts[1] || 'Unknown Artist',
          release_year: Number(parts[2]) || 2010,
          genre: parts[3] || 'Pop',
          language: parts[4] || 'English',
          difficulty: ['easy', 'medium', 'hard'].includes((parts[5] || '').toLowerCase())
            ? parts[5].toLowerCase()
            : 'medium',
          lyrics_clue: parts[6] || null,
        };
      });

    if (!rows.length) return NextResponse.json({ error: 'No valid song lines found.' }, { status: 400 });
    const { data, error } = await supabase.from('songs').insert(rows).select('*');
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ imported: data?.length || 0 });
  }

  const { data, error } = await supabase
    .from('songs')
    .insert({
      title: body.title,
      artist: body.artist,
      release_year: Number(body.release_year),
      genre: body.genre,
      language: body.language,
      difficulty: body.difficulty || 'medium',
      audio_url: body.audio_url || null,
      clip_duration: Number(body.clip_duration) || 15,
      lyrics_clue: body.lyrics_clue || null,
      artist_hint: body.artist_hint || null,
      extra_hint: body.extra_hint || null,
    })
    .select('*')
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ song: data });
}

export async function DELETE(req: Request) {
  const supabase = createAdminClient();
  const { searchParams } = new URL(req.url);
  const id = searchParams.get('id');
  if (!id) return NextResponse.json({ error: 'Song ID required.' }, { status: 400 });
  await supabase.from('songs').delete().eq('id', id);
  return NextResponse.json({ ok: true });
}
