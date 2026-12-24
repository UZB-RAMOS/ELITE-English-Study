import { AssistantRefusal, type LLMProvider } from './provider';

const ANSWERS = {
  uz: `**Demo javob.** Bu haqiqiy sunʼiy intellekt emas, maktab hali modelni ulamagan.

- Savolingiz qabul qilindi.
- Misol: **I have been to London.** Bu gapda present perfect ishlatilgan.`,
  ru: `**Демо-ответ.** Это не настоящий искусственный интеллект: школа ещё не подключила модель.

- Ваш вопрос принят.
- Пример: **I have been to London.** Здесь использовано время present perfect.`,
  en: `**Demo answer.** This is not a real language model: the school has not connected one yet.

- Your question was received.
- Example: **I have been to London.** This sentence uses the present perfect.`,
};

/** Canned answers for local work and browser tests. Each of them is marked as a demo on the page. */
export const mockLLM: LLMProvider = {
  key: 'mock',
  demo: true,
  async *reply(messages, signal, system = '') {
    const question = messages.at(-1)?.body ?? '';
    if (question === 'test:refuse') throw new AssistantRefusal();
    if (question === 'test:fail') throw new Error('mock provider failure');
    const locale = /interface language: (uz|ru|en)/.exec(system)?.[1] as keyof typeof ANSWERS | undefined;
    for (const piece of ANSWERS[locale ?? 'uz'].match(/[\s\S]{1,12}/g)!) {
      if (signal.aborted) return;
      await new Promise((resolve) => setTimeout(resolve, 20));
      yield piece;
    }
  },
};
