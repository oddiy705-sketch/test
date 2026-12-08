import crypto from 'crypto';

export interface TelegramWebAppUser {
  id: number;
  first_name: string;
  last_name?: string;
  username?: string;
  language_code?: string;
  photo_url?: string;
}

export interface VerifiedInitData {
  user: TelegramWebAppUser;
  auth_date: number;
  query_id?: string;
  start_param?: string;
}

/**
 * Verifies Telegram Mini App `initData` using HMAC-SHA256 per Telegram Bot API spec.
 */
export function verifyTelegramInitData(
  initData: string,
  botToken: string,
  maxAgeSeconds = 86400
): VerifiedInitData | null {
  if (!initData || !botToken) return null;

  const params = new URLSearchParams(initData);
  const hash = params.get('hash');
  if (!hash) return null;

  const entries: string[] = [];
  params.forEach((value, key) => {
    if (key !== 'hash') {
      entries.push(`${key}=${value}`);
    }
  });
  entries.sort();
  const dataCheckString = entries.join('\n');

  const secretKey = crypto
    .createHmac('sha256', 'WebAppData')
    .update(botToken)
    .digest();

  const calculatedHash = crypto
    .createHmac('sha256', secretKey)
    .update(dataCheckString)
    .digest('hex');

  const hashBuf = Buffer.from(hash, 'hex');
  const calcBuf = Buffer.from(calculatedHash, 'hex');
  if (
    hashBuf.length !== calcBuf.length ||
    !crypto.timingSafeEqual(hashBuf, calcBuf)
  ) {
    return null;
  }

  const authDate = Number(params.get('auth_date') || '0');
  const nowSeconds = Math.floor(Date.now() / 1000);
  if (!authDate || nowSeconds - authDate > maxAgeSeconds) {
    return null;
  }

  const userRaw = params.get('user');
  if (!userRaw) return null;

  try {
    const user = JSON.parse(userRaw) as TelegramWebAppUser;
    if (!user?.id) return null;

    return {
      user,
      auth_date: authDate,
      query_id: params.get('query_id') ?? undefined,
      start_param: params.get('start_param') ?? undefined,
    };
  } catch {
    return null;
  }
}

/**
 * Checks whether a Telegram user is currently a member of the configured group.
 */
export async function checkGroupMembership(
  telegramUserId: number,
  groupId: string,
  botToken: string
): Promise<boolean> {
  try {
    const url = `https://api.telegram.org/bot${botToken}/getChatMember?chat_id=${encodeURIComponent(
      groupId
    )}&user_id=${telegramUserId}`;

    const res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) return false;

    const data = (await res.json()) as {
      ok: boolean;
      result?: { status?: string; is_member?: boolean };
    };

    if (!data.ok || !data.result?.status) return false;

    const status = data.result.status;
    if (status === 'creator' || status === 'administrator' || status === 'member') {
      return true;
    }
    if (status === 'restricted' && data.result.is_member) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

/**
 * Sends a message with optional inline keyboard via Telegram Bot API.
 */
export async function sendTelegramMessage(
  botToken: string,
  chatId: number | string,
  text: string,
  replyMarkup?: Record<string, unknown>
): Promise<void> {
  await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chat_id: chatId,
      text,
      parse_mode: 'HTML',
      ...(replyMarkup ? { reply_markup: replyMarkup } : {}),
    }),
  });
}

export async function answerCallbackQuery(
  botToken: string,
  callbackQueryId: string,
  text?: string
): Promise<void> {
  await fetch(`https://api.telegram.org/bot${botToken}/answerCallbackQuery`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      callback_query_id: callbackQueryId,
      ...(text ? { text } : {}),
    }),
  });
}

export async function editTelegramMessageText(
  botToken: string,
  chatId: number | string,
  messageId: number,
  text: string,
  replyMarkup?: Record<string, unknown>
): Promise<void> {
  await fetch(`https://api.telegram.org/bot${botToken}/editMessageText`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chat_id: chatId,
      message_id: messageId,
      text,
      parse_mode: 'HTML',
      ...(replyMarkup ? { reply_markup: replyMarkup } : {}),
    }),
  });
}
