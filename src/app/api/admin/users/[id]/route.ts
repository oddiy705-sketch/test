import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth';
import { getSupabaseAdmin } from '@/lib/supabase';
import { sendTelegramMessage } from '@/lib/telegram';
import { SUPERADMIN_TELEGRAM_ID } from '@/lib/superadmin';
import type { ApprovalStatus, UserRole } from '@/types';

interface UpdateUserBody {
  is_banned?: boolean;
  is_active?: boolean;
  subscription_expires_at?: string | null;
  role?: UserRole;
  approval_status?: ApprovalStatus;
  folder_ids?: string[];
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin(req);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  let body: UpdateUserBody;
  try {
    body = (await req.json()) as UpdateUserBody;
  } catch {
    return NextResponse.json({ error: 'Notoʼgʼri JSON.' }, { status: 400 });
  }

  // Prevent admin from banning or demoting themselves accidentally
  if (id === auth.ctx.user.id) {
    if (body.is_banned === true || body.role === 'user') {
      return NextResponse.json(
        { error: 'Oʼzingizni ban qila olmaysiz yoki rolingizni pasaytira olmaysiz.' },
        { status: 400 }
      );
    }
  }

  const updates: Record<string, unknown> = {};
  if (typeof body.is_banned === 'boolean') updates.is_banned = body.is_banned;
  if (typeof body.is_active === 'boolean') updates.is_active = body.is_active;
  if (body.subscription_expires_at !== undefined) {
    if (body.subscription_expires_at === null || body.subscription_expires_at === '') {
      updates.subscription_expires_at = null;
    } else {
      const parsed = new Date(body.subscription_expires_at);
      if (Number.isNaN(parsed.getTime())) {
        return NextResponse.json(
          { error: 'Notoʼgʼri sana formati.' },
          { status: 400 }
        );
      }
      updates.subscription_expires_at = parsed.toISOString();
    }
  }
  if (body.role === 'admin' || body.role === 'user') {
    updates.role = body.role;
  }
  if (
    body.approval_status === 'pending' ||
    body.approval_status === 'approved' ||
    body.approval_status === 'rejected'
  ) {
    updates.approval_status = body.approval_status;
  }

  if (Object.keys(updates).length === 0 && !Array.isArray(body.folder_ids)) {
    return NextResponse.json(
      { error: 'Yangilash uchun maʼlumot yuborilmadi.' },
      { status: 400 }
    );
  }

  const supabase = getSupabaseAdmin();
  const { data: targetUser } = await supabase
    .from('users')
    .select('id, role, approval_status, telegram_id')
    .eq('id', id)
    .maybeSingle();

  if (!targetUser) {
    return NextResponse.json(
      { error: 'Foydalanuvchi topilmadi.' },
      { status: 404 }
    );
  }

  if (targetUser.role === 'superadmin') {
    return NextResponse.json(
      { error: 'Superadminni tahrirlash mumkin emas.' },
      { status: 403 }
    );
  }

  if (
    auth.ctx.user.role !== 'superadmin' &&
    (targetUser.role === 'admin' || body.role !== undefined)
  ) {
    return NextResponse.json(
      { error: 'Adminlarni faqat Superadmin boshqara oladi.' },
      { status: 403 }
    );
  }

  let user;
  if (Object.keys(updates).length > 0) {
    const { data, error } = await supabase
      .from('users')
      .update(updates)
      .eq('id', id)
      .select('*')
      .single();

    if (error || !data) {
      return NextResponse.json(
        { error: `Foydalanuvchini yangilashda xatolik: ${error?.message}` },
        { status: 500 }
      );
    }
    user = data;
  } else {
    const { data, error } = await supabase
      .from('users')
      .select('*')
      .eq('id', id)
      .single();
    if (error || !data) {
      return NextResponse.json(
        { error: 'Foydalanuvchi topilmadi.' },
        { status: 404 }
      );
    }
    user = data;
  }

  // Sync user_folders if provided
  if (Array.isArray(body.folder_ids)) {
    await supabase.from('user_folders').delete().eq('user_id', id);
    const uniqueFolderIds = Array.from(new Set(body.folder_ids.filter(Boolean)));
    if (uniqueFolderIds.length > 0) {
      await supabase.from('user_folders').insert(
        uniqueFolderIds.map((folderId) => ({
          user_id: id,
          folder_id: folderId,
        }))
      );
    }
  }

  const { data: ufRows } = await supabase
    .from('user_folders')
    .select('folder_id')
    .eq('user_id', id);
  const folderIds = (ufRows || []).map((r) => r.folder_id as string);

  // Notify student via Telegram bot when approved or rejected from the web/Mini App panel
  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  const appUrl = process.env.NEXT_PUBLIC_APP_URL;
  if (
    botToken &&
    targetUser.telegram_id &&
    targetUser.telegram_id !== SUPERADMIN_TELEGRAM_ID &&
    body.approval_status &&
    body.approval_status !== targetUser.approval_status
  ) {
    if (body.approval_status === 'approved') {
      await sendTelegramMessage(
        botToken,
        targetUser.telegram_id,
        `🎉 <b>Tabriklaymiz!</b>\n\nOʼqituvchi sizga testlarni ishlash uchun ruxsat berdi.\nQuyidagi tugmani bosib testlarni boshlashingiz mumkin:`,
        appUrl
          ? {
              inline_keyboard: [
                [
                  {
                    text: '🚀 Testlarni ochish',
                    web_app: { url: appUrl.replace(/\/$/, '') },
                  },
                ],
              ],
            }
          : undefined
      );
    } else if (body.approval_status === 'rejected') {
      await sendTelegramMessage(
        botToken,
        targetUser.telegram_id,
        `❌ Kechirasiz, oʼqituvchi tomonidan testlarga kirish soʼrovingiz rad etildi.`
      );
    }
  }

  return NextResponse.json({ user: { ...user, folder_ids: folderIds } });
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin(req);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  if (id === auth.ctx.user.id) {
    return NextResponse.json(
      { error: 'Oʼzingizni oʼchira olmaysiz.' },
      { status: 400 }
    );
  }

  const supabase = getSupabaseAdmin();
  const { data: targetUser } = await supabase
    .from('users')
    .select('id, role, approval_status, telegram_id')
    .eq('id', id)
    .maybeSingle();

  if (!targetUser) {
    return NextResponse.json(
      { error: 'Foydalanuvchi topilmadi.' },
      { status: 404 }
    );
  }

  if (targetUser.role === 'superadmin') {
    return NextResponse.json(
      { error: 'Superadminni oʼchirish mumkin emas.' },
      { status: 403 }
    );
  }

  if (auth.ctx.user.role !== 'superadmin' && targetUser.role === 'admin') {
    return NextResponse.json(
      { error: 'Adminni faqat Superadmin oʼchira oladi.' },
      { status: 403 }
    );
  }

  const { data: user, error } = await supabase
    .from('users')
    .update({
      is_active: false,
      subscription_expires_at: null,
      role: 'user',
    })
    .eq('id', id)
    .select('*')
    .single();

  if (error || !user) {
    return NextResponse.json(
      { error: `Foydalanuvchini oʼchirishda xatolik: ${error?.message}` },
      { status: 500 }
    );
  }

  return NextResponse.json({ user });
}
