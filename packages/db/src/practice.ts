import { countWords, type EconomyConfig, type PracticeKey } from '@voyage/shared';
import { canReadWork, studentScope, type Staff } from './access';
import { audit } from './audit';
import type { Db, Tx } from './client';
import { DomainError } from './errors';
import type { PracticeTask } from './generated/prisma/client';
import type { Rubric } from './homework';
import { assertLessonOpen } from './learning';
import { lockUser } from './ledger';
import { notify } from './notifications';
import { postXp, trioTask } from './progress';

export interface ListeningQuestion {
  prompt: string;
  options: string[];
  answer: number;
}
export interface Remark {
  from: number;
  to: number;
  note: string;
}
export const questionsOf = (task: { questions: unknown }) => task.questions as ListeningQuestion[];

const findTask = async (tx: Db | Tx, userId: string, slug: string, kind: PracticeKey, config: EconomyConfig): Promise<PracticeTask> => {
  const task = await tx.practiceTask.findFirst({ where: { slug, kind, active: true } });
  if (!task) throw new DomainError('NOT_FOUND');
  if (task.lessonId) await assertLessonOpen(tx, userId, task.lessonId, config);
  return task;
};
/** XP once per task, ever. The daily task counts again on every day. */
const reward = async (tx: Tx, userId: string, task: PracticeTask, amount: number, config: EconomyConfig, now: Date) => {
  const source = { sourceType: 'PracticeTask', sourceId: task.id };
  const xp = await postXp(tx, config, { userId, amount, reason: 'PRACTICE', key: `practice:${task.id}:${userId}`, ...source });
  const trio = await trioTask(tx, userId, 'PRACTICE', config, now);
  return { xp, coins: trio.coins + trio.streakCoins };
};

/** The free tasks of the hub; tasks that belong to a lesson are opened from that lesson. */
export const listPractice = async (db: Db, userId: string, kind: PracticeKey) => {
  const rows = await db.practiceTask.findMany({
    where: { kind, active: true, lessonId: null },
    orderBy: [{ level: 'asc' }, { order: 'asc' }],
    include: {
      attempts: { where: { userId }, orderBy: { percent: 'desc' }, take: 1 },
      recordings: { where: { userId }, orderBy: { createdAt: 'desc' }, take: 1 },
      writings: { where: { userId } },
    },
  });
  return rows.map((task) => ({
    slug: task.slug,
    level: task.level,
    titleUz: task.titleUz,
    titleRu: task.titleRu,
    titleEn: task.titleEn,
    seconds: task.seconds,
    minWords: task.minWords,
    maxWords: task.maxWords,
    sample: task.sample,
    done: task.attempts.length + task.recordings.length + task.writings.length > 0,
    result: task.attempts[0]?.percent ?? task.recordings[0]?.teacherScore ?? task.writings[0]?.grade ?? null,
  }));
};
/** One task for its page. The right answers stay on the server. */
export const getPractice = async (db: Db, userId: string, kind: PracticeKey, slug: string, config: EconomyConfig) => {
  const task = await findTask(db, userId, slug, kind, config);
  const [attempt, recordings, writing] = await Promise.all([
    db.listeningAttempt.findFirst({ where: { taskId: task.id, userId }, orderBy: { percent: 'desc' } }),
    db.recording.findMany({ where: { taskId: task.id, userId }, orderBy: { createdAt: 'desc' }, take: 5 }),
    db.writing.findUnique({ where: { userId_taskId: { userId, taskId: task.id } } }),
  ]);
  return { ...task, questions: questionsOf(task).map(({ prompt, options }) => ({ prompt, options })), best: attempt?.percent ?? null, recordings, writing };
};

export const submitListening = (db: Db, userId: string, slug: string, answers: number[], config: EconomyConfig, now = new Date()) =>
  db.$transaction(async (tx) => {
    await lockUser(tx, userId);
    const task = await findTask(tx, userId, slug, 'LISTENING', config);
    const questions = questionsOf(task);
    if (answers.length !== questions.length || !questions.length) throw new DomainError('INVALID_STATE');
    const right = questions.map((question, index) => question.answer === answers[index]);
    const percent = Math.round((right.filter(Boolean).length / questions.length) * 100);
    await tx.listeningAttempt.create({ data: { taskId: task.id, userId, answers, percent } });
    const passed = percent >= config.practice.passPercent;
    const earned = passed ? await reward(tx, userId, task, config.practice.listeningXp, config, now) : { xp: 0, coins: 0 };
    return { percent, passed, right, ...earned };
  });

export interface RecordingInput {
  slug: string;
  fileKey: string;
  mime: string;
  seconds: number;
  consent: boolean;
  /** From the SpeechProvider; null when it is off. */
  score: { value: number; demo: boolean } | null;
}
export const saveRecording = (db: Db, userId: string, input: RecordingInput, config: EconomyConfig, now = new Date()) =>
  db.$transaction(async (tx) => {
    if (!input.consent) throw new DomainError('CONSENT_NEEDED');
    if (input.seconds < 1 || input.seconds > config.recordings.maxSeconds) throw new DomainError('INVALID_STATE');
    await lockUser(tx, userId);
    const task = await findTask(tx, userId, input.slug, 'SPEAKING', config);
    const { id } = await tx.recording.create({
      data: {
        taskId: task.id,
        userId,
        fileKey: input.fileKey,
        mime: input.mime,
        seconds: Math.round(input.seconds),
        consentAt: now,
        autoScore: input.score?.value ?? null,
        demo: input.score?.demo ?? false,
        expiresAt: new Date(now.getTime() + config.recordings.keepDays * 86_400_000),
        createdAt: now,
      },
    });
    return { id, score: input.score, ...(await reward(tx, userId, task, config.practice.speakingXp, config, now)) };
  });

export interface RecordingReview {
  score: number;
  comment: string;
  rubric: Rubric;
  replyKey: string | null;
}
/** The teacher's grade replaces the automatic one everywhere. */
export const reviewRecording = (db: Db, staff: Staff, id: string, { score, comment, rubric, replyKey }: RecordingReview, now = new Date()) =>
  db.$transaction(async (tx) => {
    const row = await tx.recording.findFirst({ where: { id, user: studentScope(staff) }, include: { task: true } });
    if (!row) throw new DomainError('NOT_ALLOWED');
    const data = { teacherScore: score, comment, rubric, reviewedById: staff.id, reviewedAt: now, ...(replyKey && { replyKey }) };
    await tx.recording.update({ where: { id }, data });
    await audit(tx, { actorId: staff.id, action: 'GRADED', targetType: 'Recording', targetId: id, before: { teacherScore: row.teacherScore }, after: data });
    const { titleUz, titleRu, titleEn, slug } = row.task;
    await notify(tx, { userId: row.userId, type: 'HOMEWORK', params: { titleUz, titleRu, titleEn, state: 'GRADED' }, href: `/practice/speaking/${slug}` });
  });

export const saveWriting = (db: Db, userId: string, slug: string, text: string, config: EconomyConfig, now = new Date()) =>
  db.$transaction(async (tx) => {
    await lockUser(tx, userId);
    const task = await findTask(tx, userId, slug, 'WRITING', config);
    const words = countWords(text);
    if (words < task.minWords || words > task.maxWords) throw new DomainError('WORD_LIMIT');
    const where = { userId_taskId: { userId, taskId: task.id } };
    if ((await tx.writing.findUnique({ where }))?.state === 'GRADED') throw new DomainError('INVALID_STATE');
    const data = { text, words, state: 'SUBMITTED' as const, remarks: [], hint: '' };
    const { id } = await tx.writing.upsert({ where, create: { userId, taskId: task.id, ...data }, update: data });
    return { id, words, ...(await reward(tx, userId, task, config.practice.writingXp, config, now)) };
  });
export interface WritingReview {
  state: 'GRADED' | 'RETURNED';
  grade: number | null;
  comment: string;
  rubric: Rubric;
  remarks: Remark[];
  replyKey: string | null;
}
export const reviewWriting = (db: Db, staff: Staff, id: string, { state, grade, comment, rubric, remarks, replyKey }: WritingReview) =>
  db.$transaction(async (tx) => {
    const row = await tx.writing.findFirst({ where: { id, user: studentScope(staff) }, include: { task: true } });
    if (!row) throw new DomainError('NOT_ALLOWED');
    if (remarks.some(({ from, to }) => from < 0 || to <= from || to > row.text.length)) throw new DomainError('INVALID_STATE');
    const data = {
      state,
      grade: state === 'GRADED' ? grade : null,
      comment,
      rubric,
      remarks: remarks.map((remark) => ({ ...remark })),
      reviewedById: staff.id,
      ...(replyKey && { replyKey }),
    };
    if (!(await tx.writing.updateMany({ where: { id, state: 'SUBMITTED' }, data })).count) throw new DomainError('INVALID_STATE');
    await audit(tx, { actorId: staff.id, action: state, targetType: 'Writing', targetId: id, after: data });
    const { titleUz, titleRu, titleEn, slug } = row.task;
    await notify(tx, { userId: row.userId, type: 'HOMEWORK', params: { titleUz, titleRu, titleEn, state }, href: `/practice/writing/${slug}` });
  });
/** The hint of the language model is only a comment next to the text; the grade belongs to the teacher. */
export const saveHint = async (db: Db, userId: string, id: string, hint: string, demo: boolean) => {
  await db.writing.updateMany({ where: { id, userId }, data: { hint, hintDemo: demo } });
};

/** Voices older than the retention limit. The caller deletes the file first, then calls `forgetRecording`. */
export const expiredRecordings = (db: Db, now = new Date(), take = 100) =>
  db.recording.findMany({ where: { fileKey: { not: null }, expiresAt: { lt: now } }, select: { id: true, fileKey: true }, take });
export const forgetRecording = async (db: Db, id: string) => {
  await db.recording.update({ where: { id }, data: { fileKey: null } });
};
/** Voices in contest entries live as long as any other recording. */
export const expiredEntryVoices = (db: Db, keepDays: number, now = new Date(), take = 100) =>
  db.contestSubmission.findMany({
    where: { audioKey: { not: null }, updatedAt: { lt: new Date(now.getTime() - keepDays * 86_400_000) } },
    select: { id: true, audioKey: true },
    take,
  });
export const forgetEntryVoice = async (db: Db, id: string) => {
  await db.contestSubmission.update({ where: { id }, data: { audioKey: null, audioMime: null } });
};

/** Who may download a private file: the owner, the owner's teachers and the admins above them. */
export const canReadFile = async (db: Db, viewer: Staff, key: string): Promise<boolean> => {
  const [voice, work, writing, bug, entry] = await Promise.all([
    db.recording.findFirst({ where: { OR: [{ fileKey: key }, { replyKey: key }] }, select: { userId: true } }),
    db.homeworkSubmission.findFirst({ where: { OR: [{ fileKey: key }, { audioKey: key }] }, select: { userId: true } }),
    db.writing.findFirst({ where: { replyKey: key }, select: { userId: true } }),
    db.bugReport.findFirst({ where: { fileKey: key }, select: { userId: true } }),
    db.contestSubmission.findFirst({ where: { audioKey: key }, select: { team: { select: { members: { select: { userId: true } } } } } }),
  ]);
  if (entry) {
    for (const { userId } of entry.team.members) if (await canReadWork(db, viewer, userId)) return true;
    return false;
  }
  const ownerId = (voice ?? work ?? writing ?? bug)?.userId;
  return ownerId ? canReadWork(db, viewer, ownerId) : false;
};
