/** Stands in for the Telegram Bot API in browser tests: remembers every call, and only user 777001 is a channel member. */
import { createServer } from 'node:http';

const calls: { method: string; body: { chat_id?: string; user_id?: number; text?: string } }[] = [];
createServer(async (request, response) => {
  response.setHeader('Content-Type', 'application/json');
  if (request.url === '/calls') return response.end(JSON.stringify(calls));
  let text = '';
  for await (const chunk of request) text += chunk;
  const [, bot, method = ''] = request.url!.split('/');
  if (bot !== 'bottest-token') return response.writeHead(401).end(JSON.stringify({ ok: false, error_code: 401 }));
  const body = JSON.parse(text) as (typeof calls)[number]['body'];
  calls.push({ method, body });
  response.end(JSON.stringify({ ok: true, result: method === 'getChatMember' ? { status: body.user_id === 777001 ? 'member' : 'left' } : {} }));
}).listen(4199, '127.0.0.1');
