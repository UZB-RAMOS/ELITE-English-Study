import { BODIES, DESCRIPTIONS, TITLES } from '@voyage/shared';
import { contentSchema, type ContentFile } from '@voyage/shared/content';
import { assertSuper, type Staff } from './access';
import { audit } from './audit';
import type { Db, Tx } from './client';

const ELEMENT = { order: true, type: true, ...TITLES, ...BODIES, audioKey: true, transcript: true } as const;
const QUESTION = {
  order: true,
  type: true,
  prompt: true,
  options: true,
  answers: true,
  explanationUz: true,
  explanationRu: true,
  explanationEn: true,
} as const;
const WORD = { order: true, lemma: true, ipa: true, partOfSpeech: true, meaningUz: true, meaningRu: true, example: true, audioKey: true, level: true } as const;
const byOrder = { orderBy: { order: 'asc' } } as const;

/** Courses with their lessons and quizzes, and the vocabulary decks. No people and no results. */
export const exportContent = async (db: Db): Promise<ContentFile> => ({
  version: 1,
  courses: await db.course
    .findMany({
      orderBy: { slug: 'asc' },
      select: {
        slug: true,
        track: true,
        level: true,
        cover: true,
        ...TITLES,
        ...DESCRIPTIONS,
        modules: {
          ...byOrder,
          select: {
            order: true,
            giftCoin: true,
            ...TITLES,
            lessons: {
              ...byOrder,
              select: {
                order: true,
                block: true,
                ...TITLES,
                elements: { ...byOrder, select: ELEMENT },
                quiz: { select: { secondsLimit: true, maxAttempts: true, passPercent: true, questions: { ...byOrder, select: QUESTION } } },
                assignments: { orderBy: { createdAt: 'asc' }, select: { type: true, ...TITLES, ...BODIES } },
              },
            },
          },
        },
      },
    })
    .then((rows) => rows as ContentFile['courses']),
  decks: await db.deck.findMany({
    orderBy: { slug: 'asc' },
    select: { slug: true, track: true, level: true, ...TITLES, words: { ...byOrder, select: WORD } },
  }),
});

export interface ImportReport {
  courses: number;
  modules: number;
  lessons: number;
  decks: number;
  words: number;
}
class DryRun extends Error {}

const importCourse = async (tx: Tx, { modules, ...course }: ContentFile['courses'][number], report: ImportReport) => {
  const known = await tx.course.findUnique({ where: { slug: course.slug }, select: { id: true } });
  if (!known) report.courses += 1;
  const { id: courseId } = await tx.course.upsert({ where: { slug: course.slug }, create: course, update: course });
  for (const { lessons, ...module } of modules) {
    const at = { courseId_order: { courseId, order: module.order } };
    if (!(await tx.module.count({ where: { courseId, order: module.order } }))) report.modules += 1;
    const { id: moduleId } = await tx.module.upsert({ where: at, create: { courseId, ...module }, update: module });
    for (const { elements, quiz, assignments, ...lesson } of lessons) {
      const place = { moduleId_order: { moduleId, order: lesson.order } };
      const before = await tx.lesson.findUnique({ where: place, select: { id: true } });
      if (!before) {
        report.lessons += 1;
        await tx.lesson.create({
          data: {
            moduleId,
            ...lesson,
            elements: { create: elements },
            assignments: { create: assignments },
            ...(quiz && { quiz: { create: { ...quiz, questions: { create: quiz.questions } } } }),
          },
        });
        continue;
      }
      // A lesson that students may already use: its texts are refreshed in place, nothing is removed.
      const lessonId = before.id;
      await tx.lesson.update({ where: { id: lessonId }, data: lesson });
      for (const element of elements)
        await tx.lessonElement.upsert({ where: { lessonId_order: { lessonId, order: element.order } }, create: { lessonId, ...element }, update: element });
      if (!quiz) continue;
      const { questions, ...limits } = quiz;
      const { id: quizId } = await tx.quiz.upsert({ where: { lessonId }, create: { lessonId, ...limits }, update: limits });
      for (const question of questions)
        await tx.question.upsert({ where: { quizId_order: { quizId, order: question.order } }, create: { quizId, ...question }, update: question });
    }
  }
};
const importDeck = async (tx: Tx, { words, ...deck }: ContentFile['decks'][number], report: ImportReport) => {
  if (!(await tx.deck.count({ where: { slug: deck.slug } }))) report.decks += 1;
  const { id: deckId } = await tx.deck.upsert({ where: { slug: deck.slug }, create: deck, update: deck });
  for (const word of words) {
    const where = { deckId_lemma: { deckId, lemma: word.lemma } };
    if (!(await tx.word.count({ where: { deckId, lemma: word.lemma } }))) report.words += 1;
    await tx.word.upsert({ where, create: { deckId, ...word }, update: word });
  }
};
/** Adds and refreshes content, never deletes it. A dry run does the whole work and then rolls everything back. */
export const importContent = async (db: Db, staff: Staff, file: unknown, dryRun: boolean): Promise<ImportReport> => {
  assertSuper(staff);
  const { courses, decks } = contentSchema.parse(file);
  const report: ImportReport = { courses: 0, modules: 0, lessons: 0, decks: 0, words: 0 };
  try {
    await db.$transaction(
      async (tx) => {
        for (const course of courses) await importCourse(tx, course, report);
        for (const deck of decks) await importDeck(tx, deck, report);
        if (dryRun) throw new DryRun();
        await audit(tx, { actorId: staff.id, action: 'IMPORT', targetType: 'Course', targetId: 'content', after: { ...report } });
      },
      { timeout: 120_000 },
    );
  } catch (error) {
    if (!(error instanceof DryRun)) throw error;
  }
  return report;
};
