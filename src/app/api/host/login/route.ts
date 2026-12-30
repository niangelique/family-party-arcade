import { NextResponse } from 'next/server';
import { setHostSessionCookie } from '@/lib/auth';

export async function POST(req: Request) {
  const { username, password } = await req.json().catch(() => ({}));
  const validUser = process.env.HOST_USERNAME || 'sky';
  const validPass = process.env.HOST_PASSWORD || 'sunsun';

  if (username !== validUser || password !== validPass) {
    return NextResponse.json({ error: 'Invalid host credentials.' }, { status: 401 });
  }

  await setHostSessionCookie(validUser);
  return NextResponse.json({ ok: true });
}
