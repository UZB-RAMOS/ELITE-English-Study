import Anthropic from '@anthropic-ai/sdk';
import { env } from '../env';
import { AssistantRefusal, SYSTEM_PROMPT, type LLMProvider } from './provider';

let client: Anthropic | undefined;
const connect = () => (client ??= new Anthropic({ apiKey: env().LLM_API_KEY, maxRetries: 1, timeout: 60_000 }));

/** Claude through the official SDK. `max_tokens` also covers the model's hidden reasoning, so it is larger than an answer. */
export const anthropicProvider: LLMProvider = {
  key: 'anthropic',
  demo: false,
  async *reply(messages, signal, system = SYSTEM_PROMPT) {
    const stream = connect().beta.messages.stream(
      {
        model: env().LLM_MODEL,
        max_tokens: 4000,
        system,
        output_config: { effort: 'low' },
        // When a safety filter stops a harmless question by mistake, the API repeats it on another Claude model.
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        messages: messages.map(({ fromUser, body }) => ({ role: fromUser ? ('user' as const) : ('assistant' as const), content: body })),
      },
      { signal },
    );
    for await (const event of stream) if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') yield event.delta.text;
    if ((await stream.finalMessage()).stop_reason === 'refusal') throw new AssistantRefusal();
  },
};
