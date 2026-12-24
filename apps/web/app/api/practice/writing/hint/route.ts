import { saveHint } from '@voyage/db';
import { z } from 'zod';
import { api, ApiError } from '@/lib/api';
import { assistantProvider } from '@/lib/assistant';
import { AssistantRefusal, HINT_PROMPT } from '@/lib/assistant/provider';
import { db } from '@/lib/db';
import { log } from '@/lib/log';
import { hit } from '@/lib/rate-limit';

const body = z.object({ id: z.string().max(40) });
/** An optional hint about a text that was already handed in. It never writes the text and never gives a grade. */
export const POST = api({ body, roles: ['STUDENT'], perMinute: 3 }, async ({ user, body: { id }, request }) => {
  const provider = assistantProvider();
  if (!provider) throw new ApiError('NOT_CONFIGURED');
  const work = await db().writing.findFirst({ where: { id, userId: user.id }, select: { text: true, task: { select: { bodyEn: true } } } });
  if (!work) throw new ApiError('NOT_FOUND');
  if (!(await hit(`hint:${user.id}`, 10, 86_400)).ok) throw new ApiError('DAILY_LIMIT');
  let hint = '';
  try {
    const question = `<task>\n${work.task.bodyEn}\n</task>\n<student_text language="${user.locale}">\n${work.text}\n</student_text>`;
    for await (const piece of provider.reply([{ fromUser: true, body: question }], request.signal, HINT_PROMPT)) hint += piece;
  } catch (error) {
    if (error instanceof AssistantRefusal) throw new ApiError('TEXT_REJECTED');
    log.error('The hint failed', { provider: provider.key, error });
    throw new ApiError('INTERNAL');
  }
  await saveHint(db(), user.id, id, hint.slice(0, 2_000), provider.demo);
  return { hint: hint.slice(0, 2_000), demo: provider.demo };
});
