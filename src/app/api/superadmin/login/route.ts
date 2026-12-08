import crypto from 'crypto';
import { NextResponse } from 'next/server';
import {
  createSuperadminToken,
  SUPERADMIN_COOKIE_NAME,
} from '@/lib/superadmin';

export async function POST(req: Request) {
  const configuredPassword = process.env.SUPERADMIN_PASSWORD;
  if (!configuredPassword) {
    return NextResponse.json(
      { error: 'Serverda SUPERADMIN_PASSWORD sozlanmagan.' },
      { status: 500 }
    );
  }

  let body: { password?: string };
  try {
    body = (await req.json()) as { password?: string };
  } catch {
    return NextResponse.json({ error: 'Notoʼgʼri soʼrov.' }, { status: 400 });
  }

  const provided = body.password || '';
  const a = Buffer.from(provided, 'utf8');
  const b = Buffer.from(configuredPassword, 'utf8');

  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return NextResponse.json(
      { error: 'Parol notoʼgʼri.' },
      { status: 401 }
    );
  }

  const token = createSuperadminToken(7);
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SUPERADMIN_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 7 * 86400,
  });
  return res;
}
