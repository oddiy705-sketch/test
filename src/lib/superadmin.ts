import crypto from 'crypto';

export const SUPERADMIN_COOKIE_NAME = 'superadmin_session';
export const SUPERADMIN_TELEGRAM_ID = 900000000;

function getSigningSecret(): string {
  const base =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPERADMIN_PASSWORD ||
    'fallback-secret';
  return crypto
    .createHash('sha256')
    .update(`superadmin:${base}`)
    .digest('hex');
}

export function createSuperadminToken(ttlDays = 7): string {
  const exp = Date.now() + ttlDays * 86400 * 1000;
  const payload = Buffer.from(
    JSON.stringify({ role: 'superadmin', exp }),
    'utf8'
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

export function verifySuperadminToken(token: string): boolean {
  if (!token || !token.includes('.')) return false;
  const [payload, sig] = token.split('.');
  if (!payload || !sig) return false;

  const expectedSig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(payload)
    .digest('base64url');

  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (
    sigBuf.length !== expectedBuf.length ||
    !crypto.timingSafeEqual(sigBuf, expectedBuf)
  ) {
    return false;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(payload, 'base64url').toString('utf8')
    ) as { role?: string; exp?: number };
    return (
      parsed.role === 'superadmin' &&
      typeof parsed.exp === 'number' &&
      parsed.exp > Date.now()
    );
  } catch {
    return false;
  }
}

export function getCookieFromHeader(
  cookieHeader: string | null,
  name: string
): string | null {
  if (!cookieHeader) return null;
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    if (key === name) {
      return decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return null;
}
