import { isAllowedLink, type EconomyConfig, type RubricKey } from '@voyage/shared';
import { studentScope, type Staff } from './access';
import { audit } from './audit';
import type { Db } from './client';
import { DomainError } from './errors';
import { assertLessonOpen } from './learning';
import { lockUser } from './ledger';
import { notify } from './notifications';
import { pay, touchStreak } from './progress';

export interface HomeworkInput {
  assignmentId: string;
  text: string;
  link: string | null;
  file: { key: string; name: string } | null;
}
/** A graded work is closed. A returned or waiting one can be sent again; the previous file key comes back so the caller can remove it. */
export const submitHomework = (db: Db, userId: string, input: HomeworkInput, config: EconomyConfig, now = new Date()) =>
  db.$transaction(async (tx) => {
    await lockUser(tx, userId);
    const assignment = await tx.assignment.findUnique({ where: { id: input.assignmentId }, select: { lessonId: true } });
    if (!assignment) throw new DomainError('NOT_FOUND');
    await assertLessonOpen(tx, userId, assignment.lessonId, config);
    if (input.text.length > config.uploads.noteMax) throw new DomainError('WORD_LIMIT');
    if (input.link && !isAllowedLink(input.link)) throw new DomainError('TEXT_REJECTED');
    const where = { assignmentId_userId: { assignmentId: input.assignmentId, userId } };
    const before = await tx.homeworkSubmission.findUnique({ where });
    if (before?.state === 'GRADED') throw new DomainError('INVALID_STATE');
    const file = input.file ?? (before?.fileKey ? { key: before.fileKey, name: before.fileName ?? '' } : null);
    if (!input.text.trim() && !input.link && !file) throw new DomainError('INVALID_STATE');
    const data = {
      state: 'SUBMITTED' as const,
      text: input.text,
      link: input.link,
      fileKey: file?.key ?? null,
      fileName: file?.name ?? null,
      submittedAt: now,
    };
    const { id } = await tx.homeworkSubmission.upsert({ where, create: { assignmentId: input.assignmentId, userId, ...data }, update: data });
    await touchStreak(tx, userId, config, now);
    return { id, replaced: input.file && before?.fileKey && before.fileKey !== input.file.key ? before.fileKey : null };
  });

export type Rubric = Partial<Record<RubricKey, number>>;
export interface Review {
  state: 'GRADED' | 'RETURNED';
  grade: number | null;
  comment: string;
  rubric: Rubric;
  audioKey: string | null;
}
/** An accepted work pays its coins once, however often it was returned before. */
export const reviewHomework = (db: Db, staff: Staff, submissionId: string, review: Review, config: EconomyConfig) =>
  db.$transaction(async (tx) => {
    const submission = await tx.homeworkSubmission.findFirst({
      where: { id: submissionId, user: studentScope(staff) },
      select: { id: true, userId: true, assignmentId: true, assignment: { select: { titleUz: true, titleRu: true, titleEn: true, lessonId: true } } },
    });
    if (!submission) throw new DomainError('NOT_ALLOWED');
    const { userId, assignmentId } = submission;
    await lockUser(tx, userId);
    const { state, comment, rubric, audioKey } = review;
    const data = { state, grade: state === 'GRADED' ? review.grade : null, comment, rubric, reviewedById: staff.id, ...(audioKey && { audioKey }) };
    const changed = await tx.homeworkSubmission.updateMany({ where: { id: submissionId, state: 'SUBMITTED' }, data });
    if (!changed.count) throw new DomainError('INVALID_STATE');
    await audit(tx, { actorId: staff.id, action: state, targetType: 'HomeworkSubmission', targetId: submissionId, after: data });
    if (state === 'GRADED') {
      const entry = {
        userId,
        reason: 'HOMEWORK' as const,
        key: `homework:${assignmentId}:${userId}`,
        sourceType: 'Assignment',
        sourceId: assignmentId,
        actorId: staff.id,
      };
      await pay(tx, entry, { coin: config.homework.coin, xp: 0 });
    }
    const { lessonId, ...titles } = submission.assignment;
    await notify(tx, { userId, type: 'HOMEWORK', params: { ...titles, state }, href: `/lessons/${lessonId}?tab=upload` });
  });

/** One list for "My work": assignments, writing and speaking tasks of the student's courses with their state. */
export type WorkState = 'TODO' | 'LATE' | 'SUBMITTED' | 'RETURNED' | 'GRADED';
export const getMyWork = async (db: Db, userId: string, now = new Date()) => {
  const lesson = { module: { course: { groups: { some: { enrollments: { some: { userId, active: true } } } } } } };
  const titles = { titleUz: true, titleRu: true, titleEn: true } as const;
  const inLesson = { select: { id: true, order: true, ...titles, module: { select: { order: true, ...titles } } } } as const;
  const [assignments, tasks] = await Promise.all([
    db.assignment.findMany({ where: { lesson }, include: { lesson: inLesson, submissions: { where: { userId } } } }),
    db.practiceTask.findMany({
      where: { active: true, lesson, kind: { in: ['SPEAKING', 'WRITING'] } },
      include: { lesson: inLesson, writings: { where: { userId } }, recordings: { where: { userId }, orderBy: { createdAt: 'desc' }, take: 1 } },
    }),
  ]);
  const work = [
    ...assignments.map(({ submissions: [sent], ...row }) => ({
      id: row.id,
      kind: row.type as 'PROJECT' | 'UPLOAD' | 'SPEAKING' | 'WRITING',
      titleUz: row.titleUz,
      titleRu: row.titleRu,
      titleEn: row.titleEn,
      lesson: row.lesson,
      slug: null as string | null,
      dueAt: row.dueAt,
      state: (sent?.state ?? (row.dueAt && row.dueAt < now ? 'LATE' : 'TODO')) as WorkState,
      late: Boolean(row.dueAt && (sent ? sent.submittedAt > row.dueAt : row.dueAt < now)),
      at: sent?.submittedAt ?? null,
      grade: sent?.grade ?? null,
      comment: sent?.comment ?? '',
      rubric: (sent?.rubric ?? null) as Rubric | null,
      audioKey: sent?.audioKey ?? null,
      fileKey: sent?.fileKey ?? null,
      fileName: sent?.fileName ?? null,
      link: sent?.link ?? null,
      text: sent?.text ?? '',
    })),
    ...tasks.map(({ writings: [writing], recordings: [voice], ...row }) => ({
      id: row.id,
      kind: row.kind as 'PROJECT' | 'UPLOAD' | 'SPEAKING' | 'WRITING',
      titleUz: row.titleUz,
      titleRu: row.titleRu,
      titleEn: row.titleEn,
      lesson: row.lesson!,
      slug: row.slug as string | null,
      dueAt: null,
      state: (writing?.state ?? (voice ? (voice.reviewedAt ? 'GRADED' : 'SUBMITTED') : 'TODO')) as WorkState,
      late: false,
      at: writing?.updatedAt ?? voice?.createdAt ?? null,
      grade: writing?.grade ?? voice?.teacherScore ?? null,
      comment: writing?.comment ?? voice?.comment ?? '',
      rubric: (writing?.rubric ?? voice?.rubric ?? null) as Rubric | null,
      audioKey: writing?.replyKey ?? voice?.replyKey ?? null,
      fileKey: voice?.fileKey ?? null,
      fileName: null,
      link: null,
      text: writing?.text ?? '',
    })),
  ];
  return work.sort((a, b) => a.lesson.module.order - b.lesson.module.order || a.lesson.order - b.lesson.order);
};
export type WorkItem = Awaited<ReturnType<typeof getMyWork>>[number];
