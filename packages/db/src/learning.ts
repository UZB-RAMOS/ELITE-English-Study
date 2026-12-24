import { BODIES, gradeQuiz, isCorrect, lessonCoins, lessonXp, quizGate, testGate, TITLES, type Answers, type EconomyConfig } from '@voyage/shared';
import { groupScope, isStaff, type Staff } from './access';
import type { Db, Tx } from './client';
import { DomainError } from './errors';
import type { AttendanceState } from './generated/prisma/enums';
import { coinsLeftToday, getBalances, lockUser, postLedger } from './ledger';
import { notify } from './notifications';
import { postXp, touchStreak } from './progress';

const passMark = (quiz: { passPercent: number | null } | null, config: EconomyConfig) => quiz?.passPercent ?? config.lesson.passPercent;

/**
 * The single source of course progress. Every screen reads lessons, gates and percentages from here.
 * ASSUMPTION: the elements counted by the quiz gate are the study steps (theory, materials, audio);
 * speaking, writing, project and upload are tasks that may be done after the quiz.
 */
export const getCourseProgress = async (db: Db | Tx, userId: string, courseId: string, config: EconomyConfig) => {
  const modules = await db.module.findMany({
    where: { courseId },
    orderBy: { order: 'asc' },
    select: {
      id: true,
      order: true,
      ...TITLES,
      lessons: {
        orderBy: { order: 'asc' },
        select: {
          id: true,
          order: true,
          block: true,
          ...TITLES,
          quiz: { select: { id: true, passPercent: true } },
          completions: { where: { userId }, select: { percent: true } },
          elements: { select: { views: { where: { userId }, select: { id: true } } } },
        },
      },
    },
  });
  const flat = modules.flatMap((module) => module.lessons);
  const passed = (lesson: (typeof flat)[number]) => (lesson.completions[0]?.percent ?? -1) >= passMark(lesson.quiz, config);
  // A quiz may have its own pass mark, so the gate receives 100 or 0 instead of the percentage.
  const gates = flat.map((lesson) => ({ id: lesson.id, hasTest: lesson.quiz !== null, bestPercent: passed(lesson) ? 100 : 0 }));
  const currentId = flat.find((lesson, index) => !passed(lesson) && testGate(gates, index, 100).open)?.id ?? null;
  let index = 0;
  const result = modules.map(({ lessons: rows, ...module }) => {
    const lessons = rows.map(({ quiz, completions, elements, ...lesson }) => {
      const gate = testGate(gates, index, 100);
      const state = passed(flat[index++]!)
        ? ('DONE' as const)
        : lesson.id === currentId
          ? ('CURRENT' as const)
          : gate.open
            ? ('OPEN' as const)
            : ('LOCKED' as const);
      return {
        ...lesson,
        quizId: quiz?.id ?? null,
        percent: completions[0]?.percent ?? null,
        viewed: elements.filter((element) => element.views.length > 0).length,
        elements: elements.length,
        state,
        blockedBy: gate.open ? null : gate.blockedBy,
      };
    });
    return { ...module, lessons, done: lessons.filter((lesson) => lesson.state === 'DONE').length, total: lessons.length };
  });
  const done = result.reduce((sum, module) => sum + module.done, 0);
  return { modules: result, currentId, done, total: flat.length, percent: flat.length ? Math.round((done / flat.length) * 100) : 0 };
};
export type CourseProgress = Awaited<ReturnType<typeof getCourseProgress>>;
export type CourseLesson = CourseProgress['modules'][number]['lessons'][number];

const enrolled = (userId: string) => ({ module: { course: { groups: { some: { enrollments: { some: { userId, active: true } } } } } } });
const findLesson = async (tx: Tx, userId: string, lessonId: string) => {
  const lesson = await tx.lesson.findFirst({
    where: { id: lessonId, ...enrolled(userId) },
    include: { module: { select: { id: true, courseId: true, giftCoin: true } }, quiz: { include: { questions: { orderBy: { order: 'asc' } } } } },
  });
  if (!lesson) throw new DomainError('NOT_FOUND');
  return lesson;
};
type OpenLesson = Awaited<ReturnType<typeof findLesson>>;

/** The lesson as the student sees it, or a refusal when an earlier quiz is not passed yet. */
export const assertLessonOpen = async (tx: Db | Tx, userId: string, lessonId: string, config: EconomyConfig): Promise<CourseLesson> => {
  const lesson = await tx.lesson.findFirst({ where: { id: lessonId, ...enrolled(userId) }, select: { module: { select: { courseId: true } } } });
  if (!lesson) throw new DomainError('NOT_FOUND');
  const progress = await getCourseProgress(tx, userId, lesson.module.courseId, config);
  const item = progress.modules.flatMap((module) => module.lessons).find((row) => row.id === lessonId)!;
  if (item.state === 'LOCKED') throw new DomainError('LESSON_LOCKED');
  return item;
};

/** Remembers that a study step was opened. Returns the new state of the quiz gate. */
export const viewElement = async (db: Db, userId: string, elementId: string, config: EconomyConfig) => {
  const element = await db.lessonElement.findUnique({ where: { id: elementId }, select: { lessonId: true } });
  if (!element) throw new DomainError('NOT_FOUND');
  await assertLessonOpen(db, userId, element.lessonId, config);
  await db.elementView.createMany({ data: [{ userId, elementId }], skipDuplicates: true });
  const item = await assertLessonOpen(db, userId, element.lessonId, config);
  return quizGate(item.viewed, item.elements, config);
};

/** Stores the best result only. A better retry pays the difference, so repeating a quiz never farms rewards. */
const completeLesson = async (tx: Tx, userId: string, lesson: OpenLesson, percent: number, config: EconomyConfig, now: Date) => {
  const where = { userId_lessonId: { userId, lessonId: lesson.id } };
  const before = (await tx.lessonCompletion.findUnique({ where }))?.percent ?? null;
  if (before !== null && percent <= before) return { coins: 0, xp: 0 };
  await tx.lessonCompletion.upsert({ where, create: { userId, lessonId: lesson.id, percent }, update: { percent } });
  const own = { ...config, lesson: { ...config.lesson, maxCoins: lesson.maxCoins ?? config.lesson.maxCoins, xp: lesson.xp ?? config.lesson.xp } };
  let coins = Math.min(lessonCoins(percent, own) - lessonCoins(before ?? 0, own), await coinsLeftToday(tx, userId, 'LESSON', config.dailyCaps.lesson, now));
  const source = { userId, reason: 'LESSON' as const, sourceType: 'Lesson', sourceId: lesson.id };
  await postLedger(tx, { ...source, currency: 'COIN', amount: coins, key: `lesson:${lesson.id}:${userId}:${percent}` });
  const xp = await postXp(tx, config, {
    ...source,
    amount: lessonXp(percent, own) - lessonXp(before ?? 0, own),
    key: `lesson-xp:${lesson.id}:${userId}:${percent}`,
  });
  const pass = passMark(lesson.quiz, config);
  if (percent < pass) return { coins, xp };
  coins += await touchStreak(tx, userId, config, now);
  if ((before ?? -1) >= pass) return { coins, xp };

  const progress = await getCourseProgress(tx, userId, lesson.module.courseId, config);
  const module = progress.modules.find((row) => row.id === lesson.moduleId)!;
  const gift = { userId, currency: 'COIN' as const, amount: lesson.module.giftCoin, reason: 'MODULE_GIFT' as const };
  if (
    module.done === module.total &&
    (await postLedger(tx, { ...gift, key: `module:${lesson.moduleId}:${userId}`, sourceType: 'Module', sourceId: lesson.moduleId }))
  )
    coins += lesson.module.giftCoin;
  return { coins, xp };
};

/** Minutes until the next attempt; null when the student may start now. */
export const retryAt = async (db: Db | Tx, userId: string, quizId: string, config: EconomyConfig, now = new Date()): Promise<Date | null> => {
  const last = await db.quizAttempt.findFirst({ where: { userId, quizId, submittedAt: { not: null } }, orderBy: { submittedAt: 'desc' } });
  const at = last && new Date(last.submittedAt!.getTime() + config.lesson.retryMinutes * 60_000);
  return at && at > now ? at : null;
};

export const submitQuiz = (db: Db, userId: string, lessonId: string, answers: Answers, config: EconomyConfig, now = new Date()) =>
  db.$transaction(async (tx) => {
    await lockUser(tx, userId);
    const lesson = await findLesson(tx, userId, lessonId);
    if (!lesson.quiz) throw new DomainError('NOT_FOUND');
    const item = await assertLessonOpen(tx, userId, lessonId, config);
    if (!quizGate(item.viewed, item.elements, config).open) throw new DomainError('QUIZ_LOCKED');
    const { id: quizId, questions, maxAttempts } = lesson.quiz;
    if (maxAttempts !== null && (await tx.quizAttempt.count({ where: { userId, quizId, submittedAt: { not: null } } })) >= maxAttempts)
      throw new DomainError('ATTEMPT_LIMIT');
    if (await retryAt(tx, userId, quizId, config, now)) throw new DomainError('RETRY_LATER');
    const grade = gradeQuiz(questions, answers);
    await tx.quizAttempt.create({ data: { userId, quizId, answers, percent: grade.percent, submittedAt: now } });
    const passed = grade.percent >= passMark(lesson.quiz, config);
    // The right answers leave the server only after the quiz is passed; before that the student learns what to look at again.
    const review = questions.map((question) => ({
      id: question.id,
      right: isCorrect(question, answers[question.id]),
      answers: passed ? question.answers : [],
      explanationUz: question.explanationUz,
      explanationRu: question.explanationRu,
      explanationEn: question.explanationEn,
    }));
    return { ...grade, passed, review, ...(await completeLesson(tx, userId, lesson, grade.percent, config, now)) };
  });

/** A lesson without a quiz is finished when every study step has been opened. It counts as 100 percent. */
export const finishReadingLesson = (db: Db, userId: string, lessonId: string, config: EconomyConfig, now = new Date()) =>
  db.$transaction(async (tx) => {
    await lockUser(tx, userId);
    const lesson = await findLesson(tx, userId, lessonId);
    if (lesson.quiz) throw new DomainError('INVALID_STATE');
    const item = await assertLessonOpen(tx, userId, lessonId, config);
    if (item.viewed < item.elements) throw new DomainError('TOO_EARLY');
    return completeLesson(tx, userId, lesson, 100, config, now);
  });

export interface AttendanceMark {
  sessionId: string;
  userId: string;
  state: AttendanceState;
  coin?: number;
}
/** Moves the coins of one lesson to `wanted`. Only the difference is posted, so the append-only ledger explains every correction. */
const settleAttendance = async (tx: Tx, mark: { sessionId: string; userId: string; state: AttendanceState; wanted: number; actorId: string | null }) => {
  const { sessionId, userId, state, wanted, actorId } = mark;
  const where = { sessionId_userId: { sessionId, userId } };
  const before = (await tx.attendance.findUnique({ where }))?.coin ?? 0;
  // Coins that were already spent cannot be taken back; the row keeps what the student really received.
  const amount = Math.max(wanted - before, -(await getBalances(tx, userId)).COIN);
  const data = { state, coin: before + amount, markedById: actorId };
  await tx.attendance.upsert({ where, create: { sessionId, userId, ...data }, update: data });
  const source = { sourceType: 'LessonSession', sourceId: sessionId };
  const turn = await tx.ledgerEntry.count({ where: { userId, reason: 'ATTENDANCE', ...source } });
  const key = `attendance:${sessionId}:${userId}:${turn}`;
  await postLedger(tx, { userId, currency: 'COIN', amount, reason: 'ATTENDANCE', key, ...(actorId && { actorId }), ...source });
};
export const markAttendance = (db: Db, staff: Staff, mark: AttendanceMark, config: EconomyConfig) =>
  db.$transaction(async (tx) => {
    const { sessionId, userId, state, coin = config.attendance.confirmedCoin } = mark;
    const session = isStaff(staff.role)
      ? await tx.lessonSession.findFirst({ where: { id: sessionId, group: { ...groupScope(staff), enrollments: { some: { userId, active: true } } } } })
      : null;
    if (!session) throw new DomainError('NOT_ALLOWED');
    await lockUser(tx, userId);
    const wanted = state === 'PRESENT' ? Math.min(Math.max(0, coin), config.attendance.confirmedCoin) : 0;
    await settleAttendance(tx, { sessionId, userId, state, wanted, actorId: staff.id });
  });

export const CHECK_IN_MINUTES = 15;
/** The student's own check-in, from a quarter of an hour before the lesson until its end. A teacher confirms it later. */
export const checkIn = (db: Db, userId: string, sessionId: string, config: EconomyConfig, now = new Date()) =>
  db.$transaction(async (tx) => {
    await lockUser(tx, userId);
    const session = await tx.lessonSession.findFirst({ where: { id: sessionId, group: { enrollments: { some: { userId, active: true } } } } });
    if (!session) throw new DomainError('NOT_FOUND');
    if (now.getTime() < session.startsAt.getTime() - CHECK_IN_MINUTES * 60_000) throw new DomainError('TOO_EARLY');
    if (now > session.endsAt) throw new DomainError('TOO_LATE');
    if (await tx.attendance.count({ where: { sessionId, userId } })) throw new DomainError('ALREADY_DONE');
    await settleAttendance(tx, { sessionId, userId, state: 'PRESENT', wanted: config.attendance.coin, actorId: null });
    return { coins: config.attendance.coin + (await touchStreak(tx, userId, config, now)) };
  });

export interface SurveyInput {
  sessionId: string;
  stars: number;
  understood: boolean;
  interesting: boolean;
  comment: string;
}
export const submitSurvey = (db: Db, userId: string, input: SurveyInput, config: EconomyConfig, now = new Date()) =>
  db.$transaction(async (tx) => {
    const session = await tx.lessonSession.findFirst({ where: { id: input.sessionId, group: { enrollments: { some: { userId, active: true } } } } });
    if (!session) throw new DomainError('NOT_FOUND');
    if (session.endsAt > now) throw new DomainError('TOO_EARLY');
    const added = await tx.surveyResponse.createMany({ data: [{ userId, ...input }], skipDuplicates: true });
    if (added.count === 0) throw new DomainError('ALREADY_DONE');
    const coins = config.survey.coin;
    const source = { sourceType: 'LessonSession', sourceId: input.sessionId };
    await postLedger(tx, { userId, currency: 'COIN', amount: coins, reason: 'SURVEY', key: `survey:${input.sessionId}:${userId}`, ...source });
    return { coins };
  });

/** Bonus coins always carry a reason that the student can read. */
export const giftCoins = (db: Db, staff: Staff, gift: { userId: string; amount: number; note: string; requestKey: string }, config: EconomyConfig) =>
  db.$transaction(async (tx) => {
    const allowed = isStaff(staff.role) && (await tx.enrollment.count({ where: { userId: gift.userId, active: true, group: groupScope(staff) } }));
    if (!allowed || staff.id === gift.userId || !Number.isInteger(gift.amount) || gift.amount < 1 || !gift.note.trim()) throw new DomainError('NOT_ALLOWED');
    await lockUser(tx, gift.userId);
    const key = `gift:${staff.id}:${gift.requestKey}`;
    if (await tx.ledgerEntry.count({ where: { key } })) return;
    if (gift.amount > (await coinsLeftToday(tx, gift.userId, 'TEACHER', config.dailyCaps.teacher))) throw new DomainError('DAILY_LIMIT');
    await postLedger(tx, { userId: gift.userId, currency: 'COIN', amount: gift.amount, reason: 'TEACHER', note: gift.note, actorId: staff.id, key });
    await notify(tx, { userId: gift.userId, type: 'COIN', params: { coins: gift.amount }, href: '/dashboard?coins=1', key });
  });

/** Everything the lesson page shows. Answers of the quiz and of the listening tasks are never selected here. */
export const getLesson = (db: Db, lessonId: string, userId: string) =>
  db.lesson.findUniqueOrThrow({
    where: { id: lessonId },
    select: {
      id: true,
      order: true,
      ...TITLES,
      sample: true,
      module: { select: { order: true, ...TITLES, course: { select: { id: true, slug: true, track: true, level: true, ...TITLES } } } },
      elements: {
        orderBy: { order: 'asc' },
        select: { id: true, type: true, ...TITLES, ...BODIES, audioKey: true, transcript: true, views: { where: { userId }, select: { id: true } } },
      },
      quiz: {
        select: {
          id: true,
          secondsLimit: true,
          maxAttempts: true,
          passPercent: true,
          questions: { orderBy: { order: 'asc' }, select: { id: true, type: true, prompt: true, options: true } },
        },
      },
      practice: { where: { active: true }, orderBy: { order: 'asc' }, select: { slug: true, kind: true } },
      assignments: {
        orderBy: { createdAt: 'asc' },
        select: { id: true, type: true, ...TITLES, ...BODIES, dueAt: true, submissions: { where: { userId } } },
      },
    },
  });
