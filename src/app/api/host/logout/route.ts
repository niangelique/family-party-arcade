import { NextResponse } from 'next/server';
import { clearHostSessionCookie } from '@/lib/auth';

export async function POST() {
  await clearHostSessionCookie();
  return NextResponse.json({ ok: true });
}
