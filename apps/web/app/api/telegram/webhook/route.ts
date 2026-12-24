import { log } from '@/lib/log';
import { hit } from '@/lib/rate-limit';
import { handleUpdate, isFromTelegram, readUpdate, telegramReady } from '@/lib/telegram';

const LIMIT = 256 * 1024;
/** Called by Telegram only: the secret header set with setWebhook is the proof. Answers 200 even to updates it ignores, or Telegram repeats them. */
export const POST = async (request: Request) => {
  if (!telegramReady()) return new Response(null, { status: 404 });
  if (!isFromTelegram(request.headers.get('x-telegram-bot-api-secret-token'))) return new Response(null, { status: 401 });
  const body = await request.text();
  if (body.length > LIMIT) return new Response(null, { status: 413 });
  try {
    const event = readUpdate(JSON.parse(body));
    if (event && (event.post || (await hit(`telegram:${event.from}`, 20, 60)).ok)) await handleUpdate(event);
    return new Response(null, { status: 200 });
  } catch (error) {
    if (error instanceof SyntaxError) return new Response(null, { status: 400 });
    log.error('Telegram update failed', { error });
    return new Response(null, { status: 500 });
  }
};
