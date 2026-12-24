import { askAssistant, clearAssistant, dropQuestion, getAssistant, hideQuestion, saveAnswer } from '@voyage/db';
import { economyConfig } from '@voyage/shared';
import { getLocale } from 'next-intl/server';
import { z } from 'zod';
import { api, ApiError } from '@/lib/api';
import { assistantProvider } from '@/lib/assistant';
import { AssistantRefusal, tutorPrompt } from '@/lib/assistant/provider';
import { db } from '@/lib/db';
import { assertFeature } from '@/lib/features';
import { log } from '@/lib/log';

const MAX_ANSWER = 6000;

export const GET = api({ roles: ['STUDENT'] }, async ({ user }) => ({
  configured: assistantProvider() !== null,
  ...(await getAssistant(db(), user.id, economyConfig)),
}));
export const DELETE = api({ roles: ['STUDENT'], perMinute: 10 }, async ({ user }) => {
  await clearAssistant(db(), user.id);
  return null;
});

/** The answer is one JSON object per line: `{ text }` pieces, then `{ done, demo }` or `{ error }`. */
export const POST = api({ body: z.object({ text: z.string().trim().min(1).max(1000) }), roles: ['STUDENT'], perMinute: 10 }, async ({ user, body }) => {
  await assertFeature('tutor');
  const provider = assistantProvider();
  if (!provider) throw new ApiError('NOT_CONFIGURED');
  const system = tutorPrompt(await getLocale(), user.cefr);
  const { questionId, messages } = await askAssistant(db(), user.id, body.text, economyConfig);
  const abort = new AbortController();
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (line: object) => {
        if (!abort.signal.aborted) controller.enqueue(encoder.encode(`${JSON.stringify(line)}\n`));
      };
      let answer = '';
      try {
        for await (const text of provider.reply(messages, abort.signal, system)) {
          answer += text;
          send({ text });
          if (answer.length > MAX_ANSWER) break;
        }
        if (!answer.trim() && !abort.signal.aborted) throw new Error('The model returned an empty answer');
        if (answer.trim()) await saveAnswer(db(), user.id, answer, provider.demo);
        send({ done: true, demo: provider.demo });
      } catch (error) {
        const refused = error instanceof AssistantRefusal;
        if (refused) await hideQuestion(db(), questionId);
        else if (!abort.signal.aborted) {
          // The text of a conversation is never logged.
          log.error('The tutor failed', { provider: provider.key, error });
          await dropQuestion(db(), questionId);
        }
        send({ error: refused ? 'REFUSED' : 'FAILED' });
      }
      if (!abort.signal.aborted) controller.close();
    },
    cancel: () => abort.abort(),
  });
  return new Response(stream, {
    headers: { 'Content-Type': 'application/x-ndjson; charset=utf-8', 'Cache-Control': 'no-store, no-transform', 'X-Accel-Buffering': 'no' },
  });
});
