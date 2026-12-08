import { NextRequest, NextResponse } from 'next/server';
import {
  ADMIN_COOKIE_NAME,
  createSessionToken,
  getAdminSession,
  isAdminPasswordConfigured,
  verifyAdminCredentials,
} from '@/lib/admin-auth';

export async function GET() {
  const configured = isAdminPasswordConfigured();
  const session = await getAdminSession();
  return NextResponse.json({
    configured,
    authenticated: session.authenticated,
    username: session.username || null,
  });
}

export async function POST(req: NextRequest) {
  if (!isAdminPasswordConfigured()) {
    return NextResponse.json(
      { error: 'ADMIN_PASSWORD is not configured in .env.local.' },
      { status: 503 }
    );
  }

  const body = (await req.json()) as { username?: string; password?: string };
  const username = body.username || 'admin';
  const password = body.password || '';

  if (!verifyAdminCredentials(username, password)) {
    return NextResponse.json({ error: 'Invalid username or password.' }, { status: 401 });
  }

  const isHttps =
    req.nextUrl.protocol === 'https:' ||
    req.headers.get('x-forwarded-proto') === 'https';

  const token = createSessionToken(username);
  const res = NextResponse.json({ ok: true, username });
  res.cookies.set(ADMIN_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isHttps,
    path: '/',
    maxAge: 60 * 60 * 24 * 7,
  });
  return res;
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(ADMIN_COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });
  return res;
}
