import { createTelegramToken, unlinkTelegram } from '@voyage/db';
import { api, ApiError } from '@/lib/api';
import { db } from '@/lib/db';
import { botUrl, telegramReady } from '@/lib/telegram';

/** Gives a deep link that joins the signed-in account to whoever opens it in Telegram within ten minutes. */
export const POST = api({ perMinute: 5 }, async ({ user }) => {
  if (!telegramReady()) throw new ApiError('NOT_CONFIGURED');
  return { url: botUrl(await createTelegramToken(db(), user.id, 'link')) };
});
export const DELETE = api({}, ({ user }) => unlinkTelegram(db(), user.id));
