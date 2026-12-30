import { cookies } from 'next/headers';
import { createSignedToken, verifySignedToken } from './token';

const HOST_COOKIE = 'fpa_host_session';
const PARTICIPANT_COOKIE = 'fpa_participant_session';

export async function setHostSessionCookie(username: string) {
  const token = await createSignedToken({
    role: 'host',
    username,
    exp: Date.now() + 1000 * 60 * 60 * 24,
  });
  cookies().set(HOST_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 24,
  });
}

export async function clearHostSessionCookie() {
  cookies().delete(HOST_COOKIE);
}

export async function requireHostSession() {
  const token = cookies().get(HOST_COOKIE)?.value;
  const session = await verifySignedToken<{ role: string; username: string }>(token);
  if (!session || session.role !== 'host') return null;
  return session;
}

export async function setParticipantSessionCookie(participantId: string, partyId: string, roomCode: string) {
  const token = await createSignedToken({
    role: 'participant',
    participantId,
    partyId,
    roomCode,
    exp: Date.now() + 1000 * 60 * 60 * 24,
  });
  cookies().set(PARTICIPANT_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 24,
  });
}

export async function getParticipantSession() {
  const token = cookies().get(PARTICIPANT_COOKIE)?.value;
  return verifySignedToken<{ role: string; participantId: string; partyId: string; roomCode: string }>(token);
}
