import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { verifySignedToken } from '@/lib/token';

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname === '/host/login' || pathname === '/api/host/login') {
    return NextResponse.next();
  }

  if (pathname.startsWith('/host') || pathname.startsWith('/api/host')) {
    const token = request.cookies.get('fpa_host_session')?.value;
    const session = await verifySignedToken<{ role: string }>(token);

    if (!session || session.role !== 'host') {
      if (pathname.startsWith('/api/')) {
        return NextResponse.json({ error: 'Unauthorized: Host login required.' }, { status: 401 });
      }
      const loginUrl = new URL('/host/login', request.url);
      loginUrl.searchParams.set('next', pathname);
      return NextResponse.redirect(loginUrl);
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/host/:path*', '/api/host/:path*'],
};
