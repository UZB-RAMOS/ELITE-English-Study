import { createHash } from 'node:crypto';
import { CEFR_LEVELS, TASTER_AUDIO, tasterAudio, type BattleDifficulty, type BattleTrack } from '@voyage/shared';
import type { Db, TypingMode } from '../../src';
import { battleQuestions, emotes } from './battle';
import { courses, type CourseSeed, type LessonSeed } from './courses';
import { placementBank } from './placement';
import { listening, speaking, writing } from './practice';
import { quizzes } from './sections';
import { bodies, descriptions, mixWords, placeAnswer, titles, type T3 } from './text';
import { course as typingCourse, dictations, phrases, prix, races, stories, words as typingWords } from './typing';
import { decks, parseWord, wordAudio } from './words';

const lessonAudio = (file: string) => `/audio/lessons/${file}.wav`;
const practiceAudio = (file: string) => `/audio/practice/${file}.wav`;
const dictationAudio = (file: string) => `/audio/typing/${file}.wav`;
/** Everything that the sample speech generator must read aloud: public path and text. */
export const spokenTexts = (): { path: string; text: string }[] => [
  ...decks.flatMap((deck) => deck.words.map((line, index) => ({ path: wordAudio(deck.slug, index), text: parseWord(line).lemma }))),
  ...courses
    .flatMap((item) => item.modules.flatMap((module) => module.lessons.flatMap(({ audio }) => audio ?? [])))
    .map(({ file, text }) => ({ path: lessonAudio(file), text })),
  ...listening.map(({ file, text }) => ({ path: practiceAudio(file), text })),
  ...dictations.map(({ file, body }) => ({ path: dictationAudio(file), text: body })),
  ...(Object.entries(TASTER_AUDIO) as [keyof typeof TASTER_AUDIO, string][]).map(([key, text]) => ({ path: tasterAudio(key), text })),
];

const THEORY: T3 = ['Nazariya', 'Теория', 'Theory'];
const MATERIALS: T3 = ['Materiallar', 'Материалы', 'Materials'];
const elementsOf = ({ theory, materials, audio }: LessonSeed) =>
  [
    { type: 'THEORY' as const, ...titles(THEORY), ...bodies(theory) },
    ...(materials ? [{ type: 'MATERIALS' as const, ...titles(MATERIALS), ...bodies(materials) }] : []),
    ...(audio ? [{ type: 'AUDIO' as const, ...titles(audio.title), audioKey: lessonAudio(audio.file), transcript: audio.text }] : []),
  ].map((element, index) => ({ ...element, order: index + 1 }));
const questionsOf = (lines: NonNullable<LessonSeed['quiz']>) =>
  lines.map(({ type = 'SINGLE', prompt, options, right = 1, why }, index) => {
    const base = { order: index + 1, type, prompt, explanationUz: why[0], explanationRu: why[1], explanationEn: why[2] };
    if (type === 'SHORT') return { ...base, options: [], answers: options };
    if (type === 'ORDER') return { ...base, options: mixWords(options[0]!), answers: options };
    if (type === 'MULTIPLE')
      return { ...base, options: options.toReversed(), answers: options.slice(0, right).map((_, at) => String(options.length - 1 - at)) };
    const placed = placeAnswer(options, index);
    return { ...base, options: placed.options, answers: [String(placed.answer)] };
  });
const lessonData = (lesson: LessonSeed, order: number, level: CourseSeed['level']) => {
  const due = (days?: number) => (days ? new Date(Date.now() + days * 86_400_000) : null);
  const task = (type: 'UPLOAD' | 'PROJECT', item: LessonSeed['upload']) =>
    item ? [{ type, ...titles(item.title), ...bodies(item.body), dueAt: due(item.dueInDays) }] : [];
  return {
    order,
    ...titles(lesson.title),
    sample: true,
    elements: { create: elementsOf(lesson) },
    ...(lesson.quiz && { quiz: { create: { questions: { create: questionsOf(lesson.quiz) } } } }),
    assignments: { create: [...task('PROJECT', lesson.project), ...task('UPLOAD', lesson.upload)] },
    practice: {
      create: [
        ...(lesson.speaking
          ? [
              {
                kind: 'SPEAKING' as const,
                slug: lesson.speaking.slug,
                level,
                seconds: lesson.speaking.seconds ?? 60,
                ...titles(lesson.speaking.title),
                ...bodies(lesson.speaking.body),
                sample: true,
              },
            ]
          : []),
        ...(lesson.writing
          ? [
              {
                kind: 'WRITING' as const,
                slug: lesson.writing.slug,
                level,
                minWords: lesson.writing.minWords,
                maxWords: lesson.writing.maxWords,
                ...titles(lesson.writing.title),
                ...bodies(lesson.writing.body),
                sample: true,
              },
            ]
          : []),
      ],
    },
  };
};

/** SAMPLE learning content. A table that already has rows is left alone, so edits made in the panel survive another run. */
export const seedContent = async (db: Db): Promise<string[]> => {
  const courseIds: string[] = [];
  for (const { slug, title, description, track, level, cover, modules } of courses) {
    const row =
      (await db.course.findUnique({ where: { slug } })) ??
      (await db.course.create({
        data: {
          slug,
          track,
          level,
          cover,
          sample: true,
          ...titles(title),
          ...descriptions(description),
          modules: {
            create: modules.map((module, index) => ({
              order: index + 1,
              ...titles(module.title),
              lessons: { create: module.lessons.map((lesson, at) => lessonData(lesson, at + 1, level)) },
            })),
          },
        },
      }));
    courseIds.push(row.id);
  }
  for (const { slug, title, level, track, words } of decks)
    if (!(await db.deck.count({ where: { slug } })))
      await db.deck.create({
        data: {
          slug,
          level,
          track,
          sample: true,
          ...titles(title),
          words: { create: words.map((line, order) => ({ ...parseWord(line), order, level, audioKey: wordAudio(slug, order), sample: true })) },
        },
      });

  const split = (line: string, turn: number) => {
    const [prompt = '', ...options] = line.split('|');
    return { prompt, ...placeAnswer(options, turn) };
  };
  /** The place of the right option looks random and is the same on every run, so no pattern of answers fits every task. */
  const spread = (slug: string, lines: string[]) => lines.map((line, index) => split(line, createHash('sha256').update(`${slug}:${index}`).digest()[0]!));
  await db.placementQuestion.createMany({
    skipDuplicates: true,
    data: CEFR_LEVELS.flatMap((level) => {
      const { grammar, vocabulary, reading } = placementBank[level];
      return [
        ...grammar.map((line, i) => ({ level, skill: 'GRAMMAR' as const, sample: true, ...split(line, i) })),
        ...vocabulary.map((line, i) => ({ level, skill: 'VOCABULARY' as const, sample: true, ...split(line, i + 1) })),
        ...reading.questions.map((line, i) => ({ level, skill: 'READING' as const, passage: reading.passage, sample: true, ...split(line, i + 2) })),
      ];
    }),
  });
  // New samples join an older database by their slug. A task that was edited or switched off in the panel stays as it is.
  await db.practiceTask.createMany({
    skipDuplicates: true,
    data: [
      ...quizzes.map(({ kind, slug, level, title, body, text, questions }, order) => ({
        slug,
        kind,
        level,
        order,
        ...titles(title),
        ...bodies(body),
        transcript: text ?? '',
        questions: spread(slug, questions),
        sample: true,
      })),
      ...listening.map(({ slug, level, file, title, text, questions }, order) => ({
        slug,
        kind: 'LISTENING' as const,
        level,
        order,
        ...titles(title),
        audioKey: practiceAudio(file),
        transcript: text,
        questions: spread(slug, questions),
        sample: true,
      })),
      ...speaking.map(({ slug, level, title, body, seconds }, order) => ({
        slug,
        kind: 'SPEAKING' as const,
        level,
        order,
        ...titles(title),
        ...bodies(body),
        seconds,
        sample: true,
      })),
      ...writing.map(({ slug, level, title, body, minWords, maxWords }, order) => ({
        slug,
        kind: 'WRITING' as const,
        level,
        order,
        ...titles(title),
        ...bodies(body),
        minWords,
        maxWords,
        sample: true,
      })),
    ],
  });

  if (!(await db.battleQuestion.count()))
    await db.battleQuestion.createMany({
      data: Object.entries(battleQuestions).flatMap(([track, levels]) =>
        Object.entries(levels).flatMap(([difficulty, lines]) =>
          lines.map((line) => {
            const [prompt = '', ...options] = line.split('|');
            return { track: track as BattleTrack, difficulty: difficulty as BattleDifficulty, prompt, options, answer: 0 };
          }),
        ),
      ),
    });
  for (const [key, currency, price] of emotes) await db.emote.upsert({ where: { key }, update: {}, create: { key, currency, price } });
  if (!(await db.typingText.count())) {
    const text = (mode: TypingMode, key: string, body: string) => ({ mode, locale: 'en', key, body });
    await db.typingText.createMany({
      data: [
        ...Object.entries(stories).flatMap(([key, list]) => list.map((body) => text('STORY', key, body))),
        ...Object.entries(typingWords).map(([key, body]) => text('WORDS', key, body)),
        ...Object.entries(phrases).map(([key, body]) => text('PHRASES', key, body)),
        ...dictations.map(({ key, file, body }) => ({ ...text('DICTATION', key, body), audioKey: dictationAudio(file) })),
        ...typingCourse.map((body, index) => text('COURSE', `lesson-${index + 1}`, body)),
        ...races.map((body) => text('RACE', 'pool', body)),
        ...prix.map((body) => text('GRAND_PRIX', 'pool', body)),
      ],
    });
  }
  return courseIds;
};
