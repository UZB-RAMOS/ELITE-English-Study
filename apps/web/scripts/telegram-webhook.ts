/** Tells Telegram where to send updates: `node scripts/telegram-webhook.ts`. Run it again after changing APP_URL or SESSION_SECRET. */
import { existsSync } from 'node:fs';
import path from 'node:path';
import { webhookSecret } from '../lib/telegram-secret.ts';

const file = path.resolve(import.meta.dirname, '../../../.env');
if (existsSync(file)) process.loadEnvFile(file);
const { TELEGRAM_BOT_TOKEN: token, SESSION_SECRET: secret, APP_URL: site, TELEGRAM_API_URL: server = 'https://api.telegram.org' } = process.env;
if (!token || !secret || !site?.startsWith('https://')) {
  console.error('Needed: TELEGRAM_BOT_TOKEN, SESSION_SECRET and an https APP_URL');
  process.exit(1);
}
const response = await fetch(`${server || 'https://api.telegram.org'}/bot${token}/setWebhook`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    url: `${new URL(site).origin}/api/telegram/webhook`,
    secret_token: webhookSecret(secret),
    allowed_updates: ['message', 'channel_post', 'edited_channel_post'],
  }),
});
const reply = (await response.json()) as { ok: boolean; description?: string };
console.log(reply.ok ? 'Webhook is set' : `Telegram refused: ${reply.description}`);
process.exit(reply.ok ? 0 : 1);
