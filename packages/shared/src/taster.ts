import type { Cefr } from './placement';

/** SAMPLE content of the front page: a lesson of six small tasks and a short level check. Nothing here is graded on the server or saved. */
export const TASTER = {
  listen: { say: 'Nice to meet you.', options: ['Nice to meet you.', 'Nice to eat you.', 'I like to meet you.'], right: 0 },
  word: { word: 'friend', ipa: 'frend', example: 'She is my best friend.' },
  order: { words: ['every', 'English', 'I', 'day.', 'learn'], answers: ['I learn English every day.'] },
  type: { before: 'My name', after: 'Ali.', answers: ['is'] },
  say: { say: 'I learn English every day.' },
  reply: { say: 'Hi! How are you?', options: ['I am ten years old.', 'I am fine, thank you. And you?', 'My name is Ali.'], right: 1 },
} as const;
export const TASTER_STEPS = ['listen', 'word', 'order', 'type', 'say', 'reply'] as const satisfies (keyof typeof TASTER)[];
export type TasterStep = (typeof TASTER_STEPS)[number];
/** What the sample voice reads for the front page. */
export const TASTER_AUDIO = { listen: TASTER.listen.say, word: TASTER.word.word, say: TASTER.say.say, reply: TASTER.reply.say } as const;
export const tasterAudio = (key: keyof typeof TASTER_AUDIO): string => `/audio/landing/${key}.wav`;

/** Two gaps for every level. The first option is the right one. */
export const LADDER: { level: Exclude<Cefr, 'PRE_A1'>; items: [prompt: string, ...options: string[]][] }[] = [
  {
    level: 'A1',
    items: [
      ['She ___ a student.', 'is', 'are', 'am'],
      ['I ___ tea in the morning.', 'drink', 'drinks', 'am drink'],
    ],
  },
  {
    level: 'A2',
    items: [
      ['We ___ a film yesterday.', 'watched', 'watch', 'are watching'],
      ['She is ___ than her brother.', 'taller', 'tall', 'the tallest'],
    ],
  },
  {
    level: 'B1',
    items: [
      ['I have lived here ___ 2020.', 'since', 'for', 'from'],
      ['If it rains, we ___ at home.', 'will stay', 'stayed', 'would stay'],
    ],
  },
  {
    level: 'B2',
    items: [
      ['The report must ___ by Friday.', 'be finished', 'finish', 'to finish'],
      ['She suggested ___ a break.', 'taking', 'to take', 'take'],
    ],
  },
  {
    level: 'C1',
    items: [
      ['Hardly ___ the door when the phone rang.', 'had I closed', 'I had closed', 'I closed'],
      ['He speaks as if he ___ everything.', 'knew', 'is knowing', 'was known'],
    ],
  },
];
/** The highest level with both answers right, counted from the bottom. The first miss ends the climb. */
export const climb = (right: boolean[]): { level: Cefr; over: boolean } => {
  let level: Cefr = 'PRE_A1';
  for (const [index, step] of LADDER.entries()) {
    const pair = right.slice(index * 2, index * 2 + 2);
    if (pair.includes(false)) return { level, over: true };
    if (pair.length < 2) return { level, over: false };
    level = step.level;
  }
  return { level, over: true };
};
