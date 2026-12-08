import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase';
import {
  answerCallbackQuery,
  editTelegramMessageText,
  sendTelegramMessage,
} from '@/lib/telegram';
import type { AppUser } from '@/types';

interface TelegramContact {
  phone_number: string;
  first_name: string;
  last_name?: string;
  user_id?: number;
}

interface TelegramUpdate {
  message?: {
    message_id: number;
    chat: {
      id: number;
      type: 'private' | 'group' | 'supergroup' | 'channel';
    };
    from?: {
      id: number;
      first_name: string;
      last_name?: string;
      username?: string;
    };
    text?: string;
    contact?: TelegramContact;
  };
  callback_query?: {
    id: string;
    from: {
      id: number;
      first_name: string;
      username?: string;
    };
    message?: {
      message_id: number;
      chat: { id: number };
      text?: string;
    };
    data?: string;
  };
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function getEnvAdminIds(): number[] {
  return (process.env.ADMIN_TELEGRAM_IDS || '')
    .split(',')
    .map((s) => Number(s.trim()))
    .filter((n) => Number.isFinite(n) && n > 0);
}

async function getAllAdminTelegramIds(): Promise<number[]> {
  const envIds = getEnvAdminIds();
  const supabase = getSupabaseAdmin();
  const { data } = await supabase
    .from('users')
    .select('telegram_id')
    .eq('role', 'admin');

  const dbIds = (data || []).map((r) => Number(r.telegram_id)).filter(Boolean);
  return Array.from(new Set([...envIds, ...dbIds]));
}

function buildMiniAppKeyboard(appUrl: string, label: string) {
  return {
    inline_keyboard: [
      [
        {
          text: label,
          web_app: { url: appUrl },
        },
      ],
    ],
  };
}

export async function POST(req: Request) {
  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  const appUrl = process.env.NEXT_PUBLIC_APP_URL;
  const webhookSecret = process.env.TELEGRAM_WEBHOOK_SECRET;
  const botUsername = process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME;

  if (!botToken) {
    return NextResponse.json(
      { ok: false, error: 'Missing TELEGRAM_BOT_TOKEN' },
      { status: 500 }
    );
  }

  if (webhookSecret) {
    const incomingSecret = req.headers.get('x-telegram-bot-api-secret-token');
    if (incomingSecret !== webhookSecret) {
      return NextResponse.json({ ok: false }, { status: 401 });
    }
  }

  let update: TelegramUpdate;
  try {
    update = (await req.json()) as TelegramUpdate;
  } catch {
    return NextResponse.json({ ok: true });
  }

  const supabase = getSupabaseAdmin();

  // 1. Handle Teacher (Admin) Approve / Reject callback button
  if (update.callback_query) {
    const cq = update.callback_query;
    const adminIds = await getAllAdminTelegramIds();
    if (!adminIds.includes(cq.from.id)) {
      await answerCallbackQuery(botToken, cq.id, 'Faqat oʼqituvchi (admin) tasdiqlay oladi.');
      return NextResponse.json({ ok: true });
    }

    const parts = (cq.data || '').split(':');
    const action = parts[0];

    // Handle 2nd-step Folder Toggle / Select All / Done callbacks
    if (action === 'tf' || action === 'tfa' || action === 'tfd') {
      const targetTgId = Number(parts[1]);
      const folderIdArg = parts[2];

      const { data: student } = await supabase
        .from('users')
        .select('*')
        .eq('telegram_id', targetTgId)
        .maybeSingle<AppUser>();

      if (!student) {
        await answerCallbackQuery(botToken, cq.id, 'Oʼquvchi topilmadi.');
        return NextResponse.json({ ok: true });
      }

      const { data: allFolders } = await supabase
        .from('quiz_folders')
        .select('id, name')
        .order('created_at', { ascending: true });

      const folderList = (allFolders || []) as { id: string; name: string }[];

      if (action === 'tf' && folderIdArg) {
        const { data: existingLink } = await supabase
          .from('user_folders')
          .select('folder_id')
          .eq('user_id', student.id)
          .eq('folder_id', folderIdArg)
          .maybeSingle();

        if (existingLink) {
          await supabase
            .from('user_folders')
            .delete()
            .eq('user_id', student.id)
            .eq('folder_id', folderIdArg);
        } else {
          await supabase
            .from('user_folders')
            .insert({ user_id: student.id, folder_id: folderIdArg });
        }

        const { data: currentLinks } = await supabase
          .from('user_folders')
          .select('folder_id')
          .eq('user_id', student.id);
        const selectedSet = new Set(
          (currentLinks || []).map((r) => r.folder_id as string)
        );

        await answerCallbackQuery(botToken, cq.id, 'Yangilandi');

        if (cq.message) {
          const folderButtons = folderList.map((f) => [
            {
              text: `${selectedSet.has(f.id) ? '✅' : '📁'} ${f.name}`,
              callback_data: `tf:${student.telegram_id}:${f.id}`,
            },
          ]);
          folderButtons.push([
            {
              text: '✅ Barcha papkalar',
              callback_data: `tfa:${student.telegram_id}`,
            },
          ]);
          folderButtons.push([
            {
              text: '🚀 Tayyor — Oʼquvchiga yuborish',
              callback_data: `tfd:${student.telegram_id}`,
            },
          ]);

          await editTelegramMessageText(
            botToken,
            cq.message.chat.id,
            cq.message.message_id,
            `✅ <b>Tasdiqlandi</b> — <b>${escapeHtml(student.first_name)} ${escapeHtml(student.last_name || '')}</b>\n\n` +
              `📁 Oʼquvchi koʼra oladigan papka(lar)ni belgilang:`,
            { inline_keyboard: folderButtons }
          );
        }
        return NextResponse.json({ ok: true });
      }

      if (action === 'tfa') {
        await supabase.from('user_folders').delete().eq('user_id', student.id);
        if (folderList.length > 0) {
          await supabase.from('user_folders').insert(
            folderList.map((f) => ({
              user_id: student.id,
              folder_id: f.id,
            }))
          );
        }
      }

      // Both `tfa` and `tfd` finalize and notify student
      const { data: finalLinks } = await supabase
        .from('user_folders')
        .select('folder_id')
        .eq('user_id', student.id);
      const finalSet = new Set(
        (finalLinks || []).map((r) => r.folder_id as string)
      );
      const assignedNames = folderList
        .filter((f) => finalSet.has(f.id))
        .map((f) => f.name);

      await answerCallbackQuery(botToken, cq.id, 'Oʼquvchiga yuborildi!');

      if (cq.message) {
        await editTelegramMessageText(
          botToken,
          cq.message.chat.id,
          cq.message.message_id,
          `✅ <b>Tasdiqlandi va papkalar biriktirildi</b>\n\n` +
            `👤 Oʼquvchi: <b>${escapeHtml(student.first_name)} ${escapeHtml(student.last_name || '')}</b>\n` +
            `📞 Telefon: ${
              student.phone_number
                ? `<a href="tg://user?id=${student.telegram_id}">${escapeHtml(student.phone_number)}</a>`
                : '—'
            }\n` +
            `📁 Papkalar: <b>${
              assignedNames.length > 0
                ? escapeHtml(assignedNames.join(', '))
                : 'Faqat papkasiz testlar'
            }</b>`
        );
      }

      await sendTelegramMessage(
        botToken,
        student.telegram_id,
        `🎉 <b>Tabriklaymiz!</b>\n\nOʼqituvchi sizga testlarni ishlash uchun ruxsat berdi.\nQuyidagi tugmani bosib testlarni boshlashingiz mumkin:`,
        appUrl ? buildMiniAppKeyboard(appUrl, '🚀 Testlarni ochish') : undefined
      );

      return NextResponse.json({ ok: true });
    }

    const targetUserId = parts[1];
    const days = Number(parts[2] || '30');

    if (!targetUserId || (action !== 'approve' && action !== 'reject')) {
      await answerCallbackQuery(botToken, cq.id, 'Notoʼgʼri buyruq.');
      return NextResponse.json({ ok: true });
    }

    const { data: student } = await supabase
      .from('users')
      .select('*')
      .eq('id', targetUserId)
      .maybeSingle<AppUser>();

    if (!student) {
      await answerCallbackQuery(botToken, cq.id, 'Oʼquvchi topilmadi.');
      return NextResponse.json({ ok: true });
    }

    if (action === 'approve') {
      const expiresAt = new Date(
        Date.now() + Math.max(days, 1) * 86400 * 1000
      ).toISOString();

      await supabase
        .from('users')
        .update({
          approval_status: 'approved',
          is_active: true,
          is_banned: false,
          subscription_expires_at: expiresAt,
        })
        .eq('id', student.id);

      const { data: allFolders } = await supabase
        .from('quiz_folders')
        .select('id, name')
        .order('created_at', { ascending: true });
      const folderList = (allFolders || []) as { id: string; name: string }[];

      if (folderList.length > 0 && cq.message) {
        const { data: currentLinks } = await supabase
          .from('user_folders')
          .select('folder_id')
          .eq('user_id', student.id);
        const selectedSet = new Set(
          (currentLinks || []).map((r) => r.folder_id as string)
        );

        await answerCallbackQuery(
          botToken,
          cq.id,
          `Tasdiqlandi (${days} kun)! Endi papkani tanlang.`
        );

        const folderButtons = folderList.map((f) => [
          {
            text: `${selectedSet.has(f.id) ? '✅' : '📁'} ${f.name}`,
            callback_data: `tf:${student.telegram_id}:${f.id}`,
          },
        ]);
        folderButtons.push([
          {
            text: '✅ Barcha papkalar',
            callback_data: `tfa:${student.telegram_id}`,
          },
        ]);
        folderButtons.push([
          {
            text: '🚀 Tayyor — Oʼquvchiga yuborish',
            callback_data: `tfd:${student.telegram_id}`,
          },
        ]);

        await editTelegramMessageText(
          botToken,
          cq.message.chat.id,
          cq.message.message_id,
          `✅ <b>Tasdiqlandi (${days} kun)</b> — <b>${escapeHtml(student.first_name)} ${escapeHtml(student.last_name || '')}</b>\n\n` +
            `📁 Endi oʼquvchi koʼra oladigan papka(lar)ni tanlang:`,
          { inline_keyboard: folderButtons }
        );
        return NextResponse.json({ ok: true });
      }

      await answerCallbackQuery(botToken, cq.id, 'Oʼquvchiga ruxsat berildi!');

      if (cq.message) {
        await editTelegramMessageText(
          botToken,
          cq.message.chat.id,
          cq.message.message_id,
          `✅ <b>Tasdiqlandi (${days} kun)</b>\n\n` +
            `👤 Oʼquvchi: <b>${escapeHtml(student.first_name)} ${escapeHtml(student.last_name || '')}</b>\n` +
            `📞 Telefon: ${
              student.phone_number
                ? `<a href="tg://user?id=${student.telegram_id}">${escapeHtml(student.phone_number)}</a>`
                : '—'
            }\n` +
            `🔗 Telegram: ${
              student.username
                ? `@${escapeHtml(student.username)}`
                : `<a href="tg://user?id=${student.telegram_id}">Profil</a>`
            }`
        );
      }

      await sendTelegramMessage(
        botToken,
        student.telegram_id,
        `🎉 <b>Tabriklaymiz!</b>\n\nOʼqituvchi sizga testlarni ishlash uchun ruxsat berdi (${days} kunlik obuna).\nQuyidagi tugmani bosib testlarni boshlashingiz mumkin:`,
        appUrl ? buildMiniAppKeyboard(appUrl, '🚀 Testlarni ochish') : undefined
      );
    } else if (action === 'reject') {
      await supabase
        .from('users')
        .update({
          approval_status: 'rejected',
        })
        .eq('id', student.id);

      await answerCallbackQuery(botToken, cq.id, 'Soʼrov rad etildi.');

      if (cq.message) {
        await editTelegramMessageText(
          botToken,
          cq.message.chat.id,
          cq.message.message_id,
          `❌ <b>Rad etildi</b>\n\n` +
            `👤 Oʼquvchi: <b>${escapeHtml(student.first_name)} ${escapeHtml(student.last_name || '')}</b>\n` +
            `📞 Telefon: ${
              student.phone_number
                ? `<a href="tg://user?id=${student.telegram_id}">${escapeHtml(student.phone_number)}</a>`
                : '—'
            }`
        );
      }

      await sendTelegramMessage(
        botToken,
        student.telegram_id,
        `❌ Kechirasiz, oʼqituvchi tomonidan testlarga kirish soʼrovingiz rad etildi.`
      );
    }

    return NextResponse.json({ ok: true });
  }

  // 2. Handle regular messages (/start, /quiz, or contact share)
  const msg = update.message;
  if (!msg || !msg.from) {
    return NextResponse.json({ ok: true });
  }

  // Group chat command
  if (msg.chat.type === 'group' || msg.chat.type === 'supergroup') {
    const text = (msg.text || '').trim().toLowerCase();
    if (
      text.startsWith('/start') ||
      text.startsWith('/test') ||
      text.startsWith('/quiz')
    ) {
      const deepLink = botUsername
        ? `https://t.me/${botUsername}?start=quiz`
        : appUrl || 'https://t.me';
      await sendTelegramMessage(
        botToken,
        msg.chat.id,
        `📝 <b>Test ishlash uchun botga kiring:</b>`,
        {
          inline_keyboard: [[{ text: '🤖 Botni ochish', url: deepLink }]],
        }
      );
    }
    return NextResponse.json({ ok: true });
  }

  const from = msg.from;
  const adminIds = await getAllAdminTelegramIds();
  const isAdmin = adminIds.includes(from.id);

  // 2A. Student shared their phone number via `request_contact`
  if (msg.contact) {
    if (msg.contact.user_id && msg.contact.user_id !== from.id) {
      await sendTelegramMessage(
        botToken,
        msg.chat.id,
        '⚠️ Iltimos, faqat oʼzingizning telefon raqamingizni tugma orqali yuboring.'
      );
      return NextResponse.json({ ok: true });
    }

    const rawPhone = msg.contact.phone_number;
    const phone = rawPhone.startsWith('+') ? rawPhone : `+${rawPhone}`;

    const { data: existing } = await supabase
      .from('users')
      .select('*')
      .eq('telegram_id', from.id)
      .maybeSingle<AppUser>();

    if (existing?.is_banned) {
      await sendTelegramMessage(
        botToken,
        msg.chat.id,
        '🚫 Sizning hisobingiz bloklangan.',
        { remove_keyboard: true }
      );
      return NextResponse.json({ ok: true });
    }

    let student: AppUser | null = null;

    if (!existing) {
      const { data: created } = await supabase
        .from('users')
        .insert({
          telegram_id: from.id,
          username: from.username ?? null,
          first_name: from.first_name || 'Oʼquvchi',
          last_name: from.last_name ?? null,
          phone_number: phone,
          role: isAdmin ? 'admin' : 'user',
          approval_status: isAdmin ? 'approved' : 'pending',
          is_active: true,
          is_banned: false,
        })
        .select('*')
        .single<AppUser>();
      student = created;
    } else {
      const nextStatus =
        existing.approval_status === 'approved' ? 'approved' : 'pending';
      const { data: updated } = await supabase
        .from('users')
        .update({
          phone_number: phone,
          username: from.username ?? existing.username,
          first_name: from.first_name || existing.first_name,
          last_name: from.last_name ?? existing.last_name,
          approval_status: nextStatus,
        })
        .eq('id', existing.id)
        .select('*')
        .single<AppUser>();
      student = updated;
    }

    if (student && student.approval_status === 'approved') {
      await sendTelegramMessage(
        botToken,
        msg.chat.id,
        `✅ Telefon raqamingiz saqlandi.`,
        { remove_keyboard: true }
      );
      if (appUrl && student.is_active) {
        await sendTelegramMessage(
          botToken,
          msg.chat.id,
          `Testlarni boshlash uchun quyidagi tugmani bosing:`,
          buildMiniAppKeyboard(appUrl, '📝 Testlarni ochish')
        );
      }
      return NextResponse.json({ ok: true });
    }

    await sendTelegramMessage(
      botToken,
      msg.chat.id,
      `✅ Rahmat! Telefon raqamingiz (<code>${phone}</code>) qabul qilindi.\n\nSoʼrovingiz oʼqituvchiga yuborildi. Tasdiqlanganidan soʼng sizga xabar beramiz!`,
      { remove_keyboard: true }
    );

    if (student) {
      const tgLink = student.username
        ? `@${escapeHtml(student.username)} (<a href="tg://user?id=${student.telegram_id}">Profil</a>)`
        : `Username yoʼq (<a href="tg://user?id=${student.telegram_id}">Profil</a>)`;

      const adminText =
        `📩 <b>Yangi oʼquvchi ruxsat soʼramoqda!</b>\n\n` +
        `👤 Ism: <b>${escapeHtml(student.first_name)} ${escapeHtml(student.last_name || '')}</b>\n` +
        `📞 Telefon: <a href="tg://user?id=${student.telegram_id}">${escapeHtml(phone)}</a>\n` +
        `🔗 Telegram: ${tgLink}\n\n` +
        `Ushbu oʼquvchiga test ishlashga ruxsat berasizmi?`;

      const adminButtons = {
        inline_keyboard: [
          [
            {
              text: '✅ Ruxsat (1 kun)',
              callback_data: `approve:${student.id}:1`,
            },
            {
              text: '✅ Ruxsat (7 kun)',
              callback_data: `approve:${student.id}:7`,
            },
          ],
          [
            {
              text: '✅ Ruxsat (30 kun)',
              callback_data: `approve:${student.id}:30`,
            },
            {
              text: '✅ Ruxsat (3 oy)',
              callback_data: `approve:${student.id}:90`,
            },
          ],
          [
            {
              text: '✅ Ruxsat (4 oy)',
              callback_data: `approve:${student.id}:120`,
            },
            {
              text: '❌ Rad etish',
              callback_data: `reject:${student.id}:0`,
            },
          ],
        ],
      };

      for (const adminId of adminIds) {
        await sendTelegramMessage(botToken, adminId, adminText, adminButtons);
      }
    }

    return NextResponse.json({ ok: true });
  }

  // 2B. /start or /test command in private chat
  const rawText = (msg.text || '').trim();
  const text = rawText.toLowerCase();
  if (
    text.startsWith('/start') ||
    text.startsWith('/test') ||
    text.startsWith('/quiz')
  ) {
    const startPayload = rawText.split(/\s+/)[1] || '';
    const targetQuizId = startPayload.startsWith('quiz_')
      ? startPayload.slice(5)
      : '';
    const cleanAppUrl = appUrl ? appUrl.replace(/\/$/, '') : '';
    const targetAppUrl =
      cleanAppUrl && targetQuizId
        ? `${cleanAppUrl}?quizId=${encodeURIComponent(targetQuizId)}`
        : cleanAppUrl;

    if (isAdmin) {
      await sendTelegramMessage(
        botToken,
        msg.chat.id,
        targetQuizId
          ? `Assalomu alaykum, <b>${escapeHtml(from.first_name)}</b> (Oʼqituvchi / Admin)!\n\nTanlangan testni ochish uchun tugmani bosing:`
          : `Assalomu alaykum, <b>${escapeHtml(from.first_name)}</b> (Oʼqituvchi / Admin)!\n\nBoshqaruv panelini ochish uchun tugmani bosing:`,
        targetAppUrl
          ? buildMiniAppKeyboard(
              targetAppUrl,
              targetQuizId ? '🚀 Testni ochish' : '🛠 Admin Panelni ochish'
            )
          : undefined
      );
      return NextResponse.json({ ok: true });
    }

    const { data: user } = await supabase
      .from('users')
      .select('*')
      .eq('telegram_id', from.id)
      .maybeSingle<AppUser>();

    if (user?.is_banned) {
      await sendTelegramMessage(
        botToken,
        msg.chat.id,
        '🚫 Sizning hisobingiz bloklangan.'
      );
      return NextResponse.json({ ok: true });
    }

    if (user && !user.is_active) {
      await sendTelegramMessage(
        botToken,
        msg.chat.id,
        '⏸ Sizning hisobingiz nofaol holatda. Faollashtirish uchun oʼqituvchiga murojaat qiling.'
      );
      return NextResponse.json({ ok: true });
    }

    if (user && user.approval_status === 'approved') {
      const hasSub =
        Boolean(user.subscription_expires_at) &&
        new Date(user.subscription_expires_at as string).getTime() > Date.now();

      if (!hasSub) {
        await sendTelegramMessage(
          botToken,
          msg.chat.id,
          '⏰ Obuna muddatingiz tugagan yoki belgilanmagan. Obunani uzaytirish uchun oʼqituvchiga murojaat qiling.'
        );
        return NextResponse.json({ ok: true });
      }

      if (targetQuizId) {
        const { data: targetQuiz } = await supabase
          .from('quizzes')
          .select('id, title, folder_id, is_published')
          .eq('id', targetQuizId)
          .maybeSingle();

        if (!targetQuiz || !targetQuiz.is_published) {
          await sendTelegramMessage(
            botToken,
            msg.chat.id,
            '⚠️ Kechirasiz, bu test topilmadi yoki hozircha yopiq.'
          );
          return NextResponse.json({ ok: true });
        }

        if (targetQuiz.folder_id) {
          const { data: uf } = await supabase
            .from('user_folders')
            .select('folder_id')
            .eq('user_id', user.id)
            .eq('folder_id', targetQuiz.folder_id)
            .maybeSingle();

          if (!uf) {
            await sendTelegramMessage(
              botToken,
              msg.chat.id,
              '🔒 Sizda ushbu test joylashgan papkaga kirish ruxsati yoʼq. Oʼqituvchiga murojaat qiling.'
            );
            return NextResponse.json({ ok: true });
          }
        }
      }

      await sendTelegramMessage(
        botToken,
        msg.chat.id,
        targetQuizId
          ? `Assalomu alaykum, <b>${escapeHtml(from.first_name)}</b>!\n\nTanlangan testni boshlash uchun quyidagi tugmani bosing:`
          : `Assalomu alaykum, <b>${escapeHtml(from.first_name)}</b>!\n\nTestlarni ishlash uchun quyidagi tugmani bosing:`,
        targetAppUrl
          ? buildMiniAppKeyboard(
              targetAppUrl,
              targetQuizId ? '🚀 Testni boshlash' : '📝 Testlarni ochish'
            )
          : undefined
      );
      return NextResponse.json({ ok: true });
    }

    if (user && user.phone_number && user.approval_status === 'pending') {
      await sendTelegramMessage(
        botToken,
        msg.chat.id,
        `⏳ Sizning soʼrovingiz (<code>${user.phone_number}</code>) hozircha koʼrib chiqilmoqda. Oʼqituvchi tasdiqlaganidan soʼng sizga xabar beramiz.`
      );
      return NextResponse.json({ ok: true });
    }

    if (user && user.approval_status === 'rejected') {
      await sendTelegramMessage(
        botToken,
        msg.chat.id,
        `❌ Kechirasiz, sizning soʼrovingiz oʼqituvchi tomonidan rad etilgan. Qayta urinib koʼrish uchun raqamingizni yuboring:`,
        {
          keyboard: [
            [{ text: '📱 Telefon raqamni yuborish', request_contact: true }],
          ],
          resize_keyboard: true,
          one_time_keyboard: true,
        }
      );
      return NextResponse.json({ ok: true });
    }

    // New student: ask for phone number
    await sendTelegramMessage(
      botToken,
      msg.chat.id,
      `Assalomu alaykum, <b>${escapeHtml(from.first_name)}</b>!\n\nTestlarni ishlash uchun avval telefon raqamingizni roʼyxatdan oʼtkazing. Pastdagi tugmani bosing:`,
      {
        keyboard: [
          [{ text: '📱 Telefon raqamni yuborish', request_contact: true }],
        ],
        resize_keyboard: true,
        one_time_keyboard: true,
      }
    );
  }

  return NextResponse.json({ ok: true });
}
