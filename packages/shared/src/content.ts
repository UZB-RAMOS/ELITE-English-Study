import { z } from 'zod';
import { CEFR_LEVELS } from './placement';
import { ELEMENT_TYPES, fitsWords, QUESTION_TYPES } from './learning';

/** The file that moves courses and decks between installations. Documented in docs/CONTENT-GUIDE.md. */
const short = z.string().trim().min(1).max(200);
const long = z.string().max(20_000).default('');
const titles = { titleUz: short, titleRu: short, titleEn: short };
const bodies = { bodyUz: long, bodyRu: long, bodyEn: long };
const descriptions = { descriptionUz: long, descriptionRu: long, descriptionEn: long };
const explanations = { explanationUz: long, explanationRu: long, explanationEn: long };
const slug = z
  .string()
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/)
  .max(80);
const order = z.number().int().min(0).max(500);
const level = z.enum(CEFR_LEVELS);
const track = z.enum(['KIDS', 'GENERAL']);
const unique = <T>(list: T[], key: (item: T) => unknown) => new Set(list.map(key)).size === list.length;

export const questionSchema = z
  .object({
    order,
    type: z.enum(QUESTION_TYPES),
    prompt: short,
    options: z.array(short).max(8),
    answers: z.array(short).min(1).max(8),
    ...explanations,
  })
  .refine(({ type, options, answers }) => type !== 'ORDER' || fitsWords(options, answers), 'ANSWER_WORDS')
  .refine(
    ({ type, options, answers }) => type === 'SHORT' || type === 'ORDER' || (options.length >= 2 && answers.every((at) => options[Number(at)] !== undefined)),
    'ANSWER_INDEX',
  )
  .refine(({ type, answers }) => type !== 'SINGLE' || answers.length === 1, 'ONE_ANSWER');
const lessonSchema = z.object({
  order,
  block: z.number().int().min(1).max(9).default(1),
  ...titles,
  elements: z
    .array(z.object({ order, type: z.enum(ELEMENT_TYPES), ...titles, ...bodies, audioKey: z.string().max(300).nullable().default(null), transcript: long }))
    .max(30)
    .refine((list) => unique(list, (item) => item.order), 'ORDER_REPEATED'),
  quiz: z
    .object({
      secondsLimit: z.number().int().min(30).max(7200).nullable(),
      maxAttempts: z.number().int().min(1).max(50).nullable(),
      passPercent: z.number().int().min(1).max(100).nullable(),
      questions: z
        .array(questionSchema)
        .min(1)
        .max(60)
        .refine((list) => unique(list, (item) => item.order), 'ORDER_REPEATED'),
    })
    .nullable(),
  assignments: z.array(z.object({ type: z.enum(['PROJECT', 'UPLOAD']), ...titles, ...bodies })).max(10),
});
export const contentSchema = z.object({
  version: z.literal(1),
  courses: z
    .array(
      z.object({
        slug,
        track,
        level,
        cover: z.string().max(40),
        ...titles,
        ...descriptions,
        modules: z
          .array(
            z.object({
              order,
              giftCoin: z.number().int().min(0).max(50),
              ...titles,
              lessons: z
                .array(lessonSchema)
                .max(60)
                .refine((list) => unique(list, (item) => item.order), 'ORDER_REPEATED'),
            }),
          )
          .max(40)
          .refine((list) => unique(list, (item) => item.order), 'ORDER_REPEATED'),
      }),
    )
    .max(50)
    .default([]),
  decks: z
    .array(
      z.object({
        slug,
        track,
        level,
        ...titles,
        words: z
          .array(
            z.object({
              order,
              lemma: short,
              ipa: z.string().max(100),
              partOfSpeech: z.string().max(40),
              meaningUz: short,
              meaningRu: short,
              example: z.string().max(300),
              audioKey: z.string().max(300).nullable().default(null),
              level,
            }),
          )
          .max(500)
          .refine((list) => unique(list, (item) => item.lemma), 'WORD_REPEATED'),
      }),
    )
    .max(100)
    .default([]),
});
export type ContentFile = z.infer<typeof contentSchema>;
