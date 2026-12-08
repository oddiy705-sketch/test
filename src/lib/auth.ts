import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from './supabase';
import {
  checkGroupMembership,
  TelegramWebAppUser,
  verifyTelegramInitData,
} from './telegram';
import {
  getCookieFromHeader,
  SUPERADMIN_COOKIE_NAME,
  SUPERADMIN_TELEGRAM_ID,
  verifySuperadminToken,
} from './superadmin';
import type { AccessStatus, AppUser } from '@/types';

export interface AuthContext {
  user: AppUser;
  accessStatus: AccessStatus;
  groupChecked: boolean;
}

function getAdminTelegramIds(): Set<number> {
  const raw = process.env.ADMIN_TELEGRAM_IDS || '';
  return new Set(
    raw
      .split(',')
      .map((s) => Number(s.trim()))
      .filter((n) => Number.isFinite(n) && n > 0)
  );
}

export function computeAccessStatus(user: AppUser): AccessStatus {
  if (user.is_banned) return 'banned';
  if (user.role === 'superadmin' || user.role === 'admin') return 'ok';
  if (!user.is_active) return 'inactive';
  if (user.approval_status === 'pending') return 'pending_approval';
  if (user.approval_status === 'rejected') return 'rejected';
  if (
    !user.subscription_expires_at ||
    new Date(user.subscription_expires_at).getTime() <= Date.now()
  ) {
    return 'subscription_expired';
  }
  return 'ok';
}

export async function authenticateRequest(
  req: Request
): Promise<
  | { ok: true; ctx: AuthContext }
  | { ok: false; response: NextResponse }
> {
  const botToken = process.env.TELEGRAM_BOT_TOKEN || '';
  const groupId = process.env.TELEGRAM_GROUP_ID || '';
  const allowDevAuth = process.env.ALLOW_DEV_AUTH === 'true';

  const initData = req.headers.get('x-telegram-init-data') || '';
  const devRole = req.headers.get('x-dev-role');

  // Check Superadmin browser cookie session first (when not inside Telegram)
  if (!initData) {
    const cookieToken = getCookieFromHeader(
      req.headers.get('cookie'),
      SUPERADMIN_COOKIE_NAME
    );
    if (cookieToken && verifySuperadminToken(cookieToken)) {
      const supabase = getSupabaseAdmin();
      const { data: existingSuper } = await supabase
        .from('users')
        .select('*')
        .eq('telegram_id', SUPERADMIN_TELEGRAM_ID)
        .maybeSingle<AppUser>();

      let superUser: AppUser | null = existingSuper;
      if (!superUser) {
        const { data: createdSuper } = await supabase
          .from('users')
          .insert({
            telegram_id: SUPERADMIN_TELEGRAM_ID,
            username: 'superadmin',
            first_name: 'Superadmin',
            last_name: '',
            role: 'superadmin',
            approval_status: 'approved',
            is_active: true,
            is_banned: false,
          })
          .select('*')
          .single<AppUser>();
        superUser = createdSuper;
      } else if (superUser.role !== 'superadmin') {
        const { data: updatedSuper } = await supabase
          .from('users')
          .update({ role: 'superadmin', is_active: true, is_banned: false })
          .eq('id', superUser.id)
          .select('*')
          .single<AppUser>();
        superUser = updatedSuper;
      }

      if (superUser) {
        return {
          ok: true,
          ctx: {
            user: superUser,
            accessStatus: 'ok',
            groupChecked: false,
          },
        };
      }
    }
  }

  let tgUser: TelegramWebAppUser | null = null;
  let isDevBypass = false;

  if (initData && botToken) {
    const verified = verifyTelegramInitData(initData, botToken);
    if (!verified) {
      return {
        ok: false,
        response: NextResponse.json(
          { error: 'Telegram autentifikatsiyasi yaroqsiz (invalid initData).' },
          { status: 401 }
        ),
      };
    }
    tgUser = verified.user;
  } else if (allowDevAuth) {
    isDevBypass = true;
    const isDevAdmin = devRole === 'admin';
    tgUser = {
      id: isDevAdmin ? 100000001 : 100000002,
      first_name: isDevAdmin ? 'Admin (Dev)' : 'Talaba (Dev)',
      last_name: 'Test',
      username: isDevAdmin ? 'dev_admin' : 'dev_user',
    };
  } else {
    return {
      ok: false,
      response: NextResponse.json(
        { error: 'Iltimos, ilovani Telegram orqali oching.' },
        { status: 401 }
      ),
    };
  }

  let groupChecked = false;
  if (!isDevBypass && groupId && botToken) {
    groupChecked = true;
    const isMember = await checkGroupMembership(tgUser.id, groupId, botToken);
    const adminIds = getAdminTelegramIds();
    if (!isMember && !adminIds.has(tgUser.id)) {
      return {
        ok: false,
        response: NextResponse.json(
          {
            error: 'Siz belgilangan Telegram guruh aʼzosi emassiz.',
            accessStatus: 'not_group_member' satisfies AccessStatus,
          },
          { status: 403 }
        ),
      };
    }
  }

  const supabase = getSupabaseAdmin();
  const adminIds = getAdminTelegramIds();
  const isEnvAdmin = adminIds.has(tgUser.id);

  // Check if user already exists
  const { data: existing, error: fetchError } = await supabase
    .from('users')
    .select('*')
    .eq('telegram_id', tgUser.id)
    .maybeSingle<AppUser>();

  if (fetchError) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: `Maʼlumotlar bazasi xatosi: ${fetchError.message}` },
        { status: 500 }
      ),
    };
  }

  let user: AppUser;

  if (!existing) {
    const initialRole =
      isEnvAdmin || (isDevBypass && devRole === 'admin') ? 'admin' : 'user';

    const { data: created, error: insertError } = await supabase
      .from('users')
      .insert({
        telegram_id: tgUser.id,
        username: tgUser.username ?? null,
        first_name: tgUser.first_name || 'Foydalanuvchi',
        last_name: tgUser.last_name ?? null,
        photo_url: tgUser.photo_url ?? null,
        role: initialRole,
        approval_status: isEnvAdmin || isDevBypass ? 'approved' : 'pending',
        is_active: true,
        is_banned: false,
        // Give dev user an active 30-day subscription on first dev run for convenience
        subscription_expires_at:
          isDevBypass && initialRole === 'user'
            ? new Date(Date.now() + 30 * 86400 * 1000).toISOString()
            : null,
      })
      .select('*')
      .single<AppUser>();

    if (insertError || !created) {
      return {
        ok: false,
        response: NextResponse.json(
          { error: `Foydalanuvchini saqlashda xatolik: ${insertError?.message}` },
          { status: 500 }
        ),
      };
    }
    user = created;
  } else {
    const nextRole = isEnvAdmin ? 'admin' : existing.role;
    const { data: updated, error: updateError } = await supabase
      .from('users')
      .update({
        username: tgUser.username ?? existing.username,
        first_name: tgUser.first_name || existing.first_name,
        last_name: tgUser.last_name ?? existing.last_name,
        photo_url: tgUser.photo_url ?? existing.photo_url,
        role: nextRole,
      })
      .eq('id', existing.id)
      .select('*')
      .single<AppUser>();

    if (updateError || !updated) {
      return {
        ok: false,
        response: NextResponse.json(
          { error: `Profilni yangilashda xatolik: ${updateError?.message}` },
          { status: 500 }
        ),
      };
    }
    user = updated;
  }

  const accessStatus = computeAccessStatus(user);

  return {
    ok: true,
    ctx: {
      user,
      accessStatus,
      groupChecked,
    },
  };
}

export async function requireActiveUser(req: Request) {
  const auth = await authenticateRequest(req);
  if (!auth.ok) return auth;

  if (auth.ctx.accessStatus !== 'ok') {
    return {
      ok: false as const,
      response: NextResponse.json(
        {
          error: 'Kirish huquqi cheklangan.',
          accessStatus: auth.ctx.accessStatus,
        },
        { status: 403 }
      ),
    };
  }

  return auth;
}

export async function requireAdmin(req: Request) {
  const auth = await authenticateRequest(req);
  if (!auth.ok) return auth;

  if (
    (auth.ctx.user.role !== 'admin' && auth.ctx.user.role !== 'superadmin') ||
    auth.ctx.user.is_banned
  ) {
    return {
      ok: false as const,
      response: NextResponse.json(
        { error: 'Faqat adminlar uchun ruxsat berilgan.' },
        { status: 403 }
      ),
    };
  }

  return auth;
}

export async function requireSuperadmin(req: Request) {
  const auth = await authenticateRequest(req);
  if (!auth.ok) return auth;

  if (auth.ctx.user.role !== 'superadmin' || auth.ctx.user.is_banned) {
    return {
      ok: false as const,
      response: NextResponse.json(
        { error: 'Faqat Superadmin uchun ruxsat berilgan.' },
        { status: 403 }
      ),
    };
  }

  return auth;
}
