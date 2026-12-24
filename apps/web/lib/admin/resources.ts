import type { Role } from '@voyage/db';
import { CEFR_LEVELS, ELEMENT_TYPES, fitsWords, isQuizSection, PRACTICE_KINDS, QUESTION_TYPES, type PracticeKey } from '@voyage/shared';
import { z } from 'zod';
import type { SessionUser } from '@/lib/session';

/** Editable tables of the staff panel. One description drives the list, the form, validation, export and import. */
type Simple = 'text' | 'textarea' | 'number' | 'boolean' | 'datetime' | 'lines' | 'numbers' | 'json' | 'audio';
interface Base {
  name: string;
  optional?: boolean;
  list?: boolean;
  min?: number;
  max?: number;
}
export type Field =
  (Base & { type: Simple; schema?: z.ZodType }) | (Base & { type: 'select'; options: readonly string[] }) | (Base & { type: 'relation'; model: string });
type Where = Record<string, unknown>;
export interface Resource {
  model: string;
  roles: readonly Role[];
  fields: Field[];
  order: Record<string, unknown>[];
  search?: string[];
  /** Rows that this staff member may see and change. */
  scope?: (user: SessionUser) => Where;
  /** A rule over several fields. Returns the name of the wrong one. */
  check?: (data: Record<string, unknown>) => string | null;
  canDelete?: boolean;
  importable?: boolean;
}
const ADMIN = ['SUPER_ADMIN'] as const;
const BRANCH = ['SUPER_ADMIN', 'BRANCH_ADMIN'] as const;
const TEACH = ['SUPER_ADMIN', 'TEACHER'] as const;
const TRACKS = ['KIDS', 'GENERAL'] as const;
const EVENT_KINDS = ['SPEAKING_CLUB', 'MOVIE_CLUB', 'GRAMMAR_CLINIC', 'OTHER'] as const;
const DIFFICULTIES = ['EASY', 'MEDIUM', 'HARD'] as const;
const text = (name: string, extra: Partial<Base> = {}): Field => ({ name, type: 'text', max: 200, ...extra });
const area = (name: string, extra: Partial<Base> = {}): Field => ({ name, type: 'textarea', max: 20_000, ...extra });
const number = (name: string, extra: Partial<Base> = {}): Field => ({ name, type: 'number', min: 0, max: 100_000_000, ...extra });
const flag = (name: string): Field => ({ name, type: 'boolean', list: true });
const pick = (name: string, options: readonly string[], extra: Partial<Base> = {}): Field => ({ name, type: 'select', options, list: true, ...extra });
const ref = (name: string, model: string, extra: Partial<Base> = {}): Field => ({ name, type: 'relation', model, list: true, ...extra });
const matching = (name: string, pattern: RegExp): Field => ({ name, type: 'text', list: true, schema: z.string().regex(pattern) });
/** One column per language. Only the Uzbek one is shown in the list. */
const titles: Field[] = [text('titleUz', { list: true }), text('titleRu'), text('titleEn')];
const three = (name: string, max = 20_000): Field[] => ['Uz', 'Ru', 'En'].map((language) => area(`${name}${language}`, { optional: true, max }));
const ownBranch = (user: SessionUser): Where => (user.role === 'SUPER_ADMIN' ? {} : { branchId: user.branchId });

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const CLOCK = /^([01]\d|2[0-3]):[0-5]\d$/;
const level = pick('level', CEFR_LEVELS);
const audio = (name = 'audioKey'): Field => ({
  name,
  type: 'audio',
  optional: true,
  schema: z
    .string()
    .regex(/^(\/audio\/[\w./-]+|[\w-]+\/[\w-]+\.\w{2,5})$/)
    .max(300),
});
const choices = z
  .array(
    z
      .object({ prompt: z.string().trim().min(1).max(300), options: z.array(z.string().trim().min(1).max(200)).min(2).max(4), answer: z.number().int().min(0) })
      .refine((item) => item.answer < item.options.length),
  )
  .max(10);
const answerExists = (data: Record<string, unknown>) => ((data.answer as number) < (data.options as string[]).length ? null : 'answer');

export const RESOURCES = {
  groups: {
    model: 'group',
    roles: BRANCH,
    order: [{ code: 'asc' }],
    search: ['code'],
    scope: ownBranch,
    fields: [
      text('code', { list: true, max: 30 }),
      ref('courseId', 'course'),
      ref('branchId', 'branch'),
      ref('teacherId', 'teacher', { optional: true }),
      { name: 'weekdays', type: 'numbers', min: 0, max: 6 },
      matching('startTime', CLOCK),
      number('minutes', { min: 10, max: 600 }),
      number('monthlySom', { list: true }),
    ],
  },
  branches: {
    model: 'branch',
    roles: ADMIN,
    order: [{ name: 'asc' }],
    search: ['name'],
    fields: [
      text('name', { list: true }),
      text('address', { list: true, optional: true }),
      { name: 'reminderDays', type: 'numbers', min: 1, max: 28, list: true },
    ],
  },
  courses: {
    model: 'course',
    roles: TEACH,
    order: [{ level: 'asc' }, { titleUz: 'asc' }],
    search: ['titleUz', 'titleRu', 'titleEn'],
    fields: [
      ...titles,
      matching('slug', SLUG),
      pick('track', TRACKS),
      level,
      ...three('description', 2000),
      pick('cover', ['a1', 'a2', 'b1', 'b2', 'c1', 'kids', 'grammar', 'vocabulary', 'speaking'], { list: false }),
    ],
  },
  modules: {
    model: 'module',
    roles: TEACH,
    order: [{ courseId: 'asc' }, { order: 'asc' }],
    search: ['titleUz', 'titleRu', 'titleEn'],
    canDelete: true,
    fields: [ref('courseId', 'course'), number('order', { list: true, min: 1, max: 500 }), ...titles, number('giftCoin', { max: 50 })],
  },
  lessons: {
    model: 'lesson',
    roles: TEACH,
    order: [{ moduleId: 'asc' }, { order: 'asc' }],
    search: ['titleUz', 'titleRu', 'titleEn'],
    canDelete: true,
    fields: [
      ref('moduleId', 'module'),
      number('order', { list: true, min: 1, max: 500 }),
      number('block', { min: 1, max: 9 }),
      ...titles,
      number('maxCoins', { optional: true, max: 200 }),
      number('xp', { optional: true, max: 1000 }),
    ],
  },
  elements: {
    model: 'lessonElement',
    roles: TEACH,
    order: [{ lessonId: 'asc' }, { order: 'asc' }],
    search: ['titleUz', 'titleRu', 'titleEn'],
    canDelete: true,
    fields: [
      ref('lessonId', 'lesson'),
      number('order', { list: true, min: 1, max: 500 }),
      pick('type', ELEMENT_TYPES),
      ...titles,
      ...three('body'),
      audio(),
      area('transcript', { optional: true }),
    ],
  },
  quizzes: {
    model: 'quiz',
    roles: TEACH,
    order: [{ createdAt: 'desc' }],
    canDelete: true,
    fields: [
      ref('lessonId', 'lesson'),
      number('secondsLimit', { optional: true, list: true, min: 30, max: 7200 }),
      number('maxAttempts', { optional: true, list: true, min: 1, max: 50 }),
      number('passPercent', { optional: true, list: true, min: 1, max: 100 }),
    ],
  },
  questions: {
    model: 'question',
    roles: TEACH,
    order: [{ quizId: 'asc' }, { order: 'asc' }],
    search: ['prompt'],
    canDelete: true,
    importable: true,
    check: ({ type, options, answers }) => {
      const [choices, right] = [options as string[], answers as string[]];
      if (type === 'SHORT') return null;
      if (type === 'ORDER') return fitsWords(choices, right) ? null : 'answers';
      if (choices.length < 2) return 'options';
      return right.every((at) => /^\d$/.test(at) && choices[Number(at)] !== undefined) && (type === 'MULTIPLE' || right.length === 1) ? null : 'answers';
    },
    fields: [
      ref('quizId', 'quiz'),
      number('order', { list: true, min: 1, max: 500 }),
      pick('type', QUESTION_TYPES),
      area('prompt', { list: true, max: 200 }),
      { name: 'options', type: 'lines', optional: true, max: 8 },
      { name: 'answers', type: 'lines', max: 8 },
      ...three('explanation', 2000),
    ],
  },
  assignments: {
    model: 'assignment',
    roles: TEACH,
    order: [{ createdAt: 'desc' }],
    search: ['titleUz', 'titleRu', 'titleEn'],
    canDelete: true,
    fields: [
      ref('lessonId', 'lesson'),
      pick('type', ['UPLOAD', 'PROJECT']),
      ...titles,
      ...three('body'),
      { name: 'dueAt', type: 'datetime', optional: true, list: true },
    ],
  },
  decks: {
    model: 'deck',
    roles: TEACH,
    order: [{ level: 'asc' }, { titleUz: 'asc' }],
    search: ['titleUz', 'titleRu', 'titleEn'],
    fields: [...titles, matching('slug', SLUG), level, pick('track', TRACKS), flag('active')],
  },
  words: {
    model: 'word',
    roles: TEACH,
    order: [{ deckId: 'asc' }, { order: 'asc' }],
    search: ['lemma', 'meaningUz', 'meaningRu'],
    canDelete: true,
    importable: true,
    fields: [
      ref('deckId', 'deck'),
      number('order', { max: 500 }),
      text('lemma', { list: true, max: 80 }),
      text('ipa', { list: true, max: 100 }),
      pick('partOfSpeech', ['noun', 'verb', 'adjective', 'adverb', 'preposition', 'pronoun', 'conjunction', 'phrase', 'number', 'other'], { list: false }),
      text('meaningUz', { list: true }),
      text('meaningRu'),
      text('example', { max: 300 }),
      audio(),
      { ...level, list: false },
      flag('active'),
    ],
  },
  practiceTasks: {
    model: 'practiceTask',
    roles: TEACH,
    order: [{ kind: 'asc' }, { level: 'asc' }, { order: 'asc' }],
    search: ['titleUz', 'titleRu', 'titleEn', 'slug'],
    check: ({ kind, questions, audioKey, minWords, maxWords }) => {
      if ((minWords as number) >= (maxWords as number)) return 'maxWords';
      if (kind === 'LISTENING' && !audioKey) return 'audioKey';
      return isQuizSection(kind as PracticeKey) && !(questions as unknown[]).length ? 'questions' : null;
    },
    fields: [
      pick('kind', PRACTICE_KINDS),
      level,
      number('order', { max: 500 }),
      matching('slug', SLUG),
      ref('lessonId', 'lesson', { optional: true, list: false }),
      ...titles,
      ...three('body', 4000),
      audio(),
      area('transcript', { optional: true }),
      { name: 'questions', type: 'json', schema: choices },
      number('minWords', { min: 1, max: 1000 }),
      number('maxWords', { min: 2, max: 1500 }),
      number('seconds', { min: 10, max: 120 }),
      flag('active'),
    ],
  },
  placementQuestions: {
    model: 'placementQuestion',
    roles: ADMIN,
    order: [{ level: 'asc' }, { skill: 'asc' }],
    search: ['prompt'],
    importable: true,
    check: answerExists,
    fields: [
      level,
      pick('skill', ['GRAMMAR', 'VOCABULARY', 'READING']),
      area('passage', { optional: true, max: 2000 }),
      area('prompt', { list: true, max: 500 }),
      { name: 'options', type: 'lines', max: 5 },
      number('answer', { max: 4 }),
      flag('active'),
    ],
  },
  battleQuestions: {
    model: 'battleQuestion',
    roles: ADMIN,
    order: [{ track: 'asc' }, { createdAt: 'desc' }],
    search: ['prompt'],
    importable: true,
    check: answerExists,
    fields: [
      pick('track', ['VOCABULARY', 'GRAMMAR', 'KIDS']),
      pick('difficulty', DIFFICULTIES),
      area('prompt', { list: true, max: 500 }),
      { name: 'options', type: 'lines', max: 5 },
      number('answer', { list: true, max: 4 }),
      flag('active'),
    ],
  },
  typingTexts: {
    model: 'typingText',
    roles: ADMIN,
    order: [{ mode: 'asc' }, { key: 'asc' }],
    search: ['key', 'body'],
    canDelete: true,
    importable: true,
    check: ({ mode, audioKey }) => (mode === 'DICTATION' && !audioKey ? 'audioKey' : null),
    fields: [
      pick('mode', ['STORY', 'WORDS', 'PHRASES', 'DICTATION', 'COURSE', 'RACE', 'GRAND_PRIX']),
      pick('locale', ['en'], { list: false }),
      text('key', { list: true, max: 40 }),
      area('body', { list: true, max: 4000 }),
      audio(),
    ],
  },
  events: {
    model: 'event',
    roles: BRANCH,
    order: [{ startsAt: 'desc' }],
    search: ['titleUz', 'titleRu', 'titleEn'],
    canDelete: true,
    scope: ownBranch,
    fields: [
      pick('kind', EVENT_KINDS),
      ...titles,
      ...three('description', 2000),
      ref('branchId', 'branch', { optional: true }),
      { name: 'startsAt', type: 'datetime', list: true },
      number('capacity', { optional: true, list: true, min: 1, max: 10_000 }),
    ],
  },
  clubs: {
    model: 'club',
    roles: BRANCH,
    order: [{ titleUz: 'asc' }],
    search: ['titleUz', 'titleRu', 'titleEn'],
    canDelete: true,
    scope: ownBranch,
    fields: [
      pick('kind', EVENT_KINDS),
      ...titles,
      text('teacherName', { list: true }),
      ref('branchId', 'branch'),
      number('weekday', { list: true, max: 6 }),
      matching('startTime', CLOCK),
      text('place'),
      number('priceSom'),
      number('capacity', { list: true, min: 1, max: 10_000 }),
    ],
  },
  contests: {
    model: 'contest',
    roles: ADMIN,
    order: [{ startsAt: 'desc' }],
    check: ({ startsAt, endsAt, minTeam, maxTeam }) =>
      (startsAt as Date) >= (endsAt as Date) ? 'endsAt' : (minTeam as number) > (maxTeam as number) ? 'maxTeam' : null,
    fields: [
      pick('kind', ['SPEAKING', 'SPELLING_BEE', 'DEBATE', 'VIDEO']),
      ...titles,
      matching('slug', SLUG),
      ...three('description', 5000),
      { name: 'startsAt', type: 'datetime', list: true },
      { name: 'endsAt', type: 'datetime', list: true },
      number('minTeam', { min: 1, max: 10 }),
      number('maxTeam', { min: 1, max: 10 }),
      { name: 'prizes', type: 'numbers', min: 0, max: 10_000 },
    ],
  },
  contestTopics: {
    model: 'contestTopic',
    roles: ADMIN,
    order: [{ eventId: 'asc' }, { order: 'asc' }],
    canDelete: true,
    fields: [ref('eventId', 'contest'), number('order', { list: true, min: 1, max: 500 }), level, ...titles, ...three('description', 4000)],
  },
  products: {
    model: 'product',
    roles: BRANCH,
    order: [{ kind: 'asc' }, { titleUz: 'asc' }],
    search: ['titleUz', 'titleRu', 'titleEn', 'sku'],
    fields: [
      text('sku', { list: true, max: 60 }),
      pick('kind', ['HERO_ITEM', 'STYLE', 'DIGITAL', 'PHYSICAL']),
      pick('slot', ['CHARACTER', 'OUTFIT', 'FRAME', 'BACKGROUND'], { optional: true, list: false }),
      ...titles,
      ...three('description', 1000),
      text('art'),
      number('price', { list: true, min: 1, max: 100_000 }),
      number('stock', { list: true, optional: true, max: 100_000 }),
      flag('preorder'),
      flag('active'),
    ],
  },
  emotes: {
    model: 'emote',
    roles: ADMIN,
    order: [{ key: 'asc' }],
    search: ['key'],
    fields: [
      text('key', { list: true, max: 40 }),
      pick('currency', ['COIN', 'BATTLE_BOLT'], { optional: true }),
      number('price', { list: true, max: 100_000 }),
    ],
  },
  contentBlocks: {
    model: 'contentBlock',
    roles: ADMIN,
    order: [{ key: 'asc' }],
    search: ['key'],
    canDelete: true,
    fields: [text('key', { list: true, max: 60 }), area('body', { list: true }), area('bodyRu', { optional: true }), area('bodyEn', { optional: true })],
  },
} satisfies Record<string, Resource>;
export type ResourceKey = keyof typeof RESOURCES;
export const isResource = (key: string): key is ResourceKey => Object.hasOwn(RESOURCES, key);

const fieldSchema = (field: Field): z.ZodType => {
  const schema = ((): z.ZodType => {
    if ('schema' in field && field.schema) return field.schema;
    const whole = z
      .number()
      .int()
      .min(field.min ?? 0)
      .max(field.max ?? 1e9);
    const words = z
      .string()
      .trim()
      .max(field.max ?? 200);
    switch (field.type) {
      case 'number':
        return whole;
      case 'boolean':
        return z.boolean();
      case 'datetime':
        return z.iso.datetime({ offset: true }).transform((value) => new Date(value));
      case 'select':
        return z.enum(field.options as [string, ...string[]]);
      case 'relation':
        return z.string().min(1).max(40);
      case 'lines':
        return z
          .array(z.string().trim().min(1).max(1000))
          .min(field.optional ? 0 : 1)
          .max(field.max ?? 300);
      case 'numbers':
        return z.array(whole).min(1).max(31);
      case 'json':
        return z.json();
      default:
        return field.optional ? words : words.min(1);
    }
  })();
  // Optional texts and lists have an empty default in the database; other optional columns accept null.
  if (!field.optional) return schema;
  return field.type === 'textarea' || field.type === 'lines' ? schema : schema.nullable();
};
export const resourceSchema = (resource: Resource) => z.object(Object.fromEntries(resource.fields.map((field) => [field.name, fieldSchema(field)])));
