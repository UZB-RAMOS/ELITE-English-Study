import { studentScope, type Prisma } from '@voyage/db';
import { pick, titleOf, TITLES, type Locale } from '@voyage/shared';
import { db } from '@/lib/db';
import { mediaUrl } from '@/lib/media';
import { fileUrl } from '@/lib/storage';
import type { SessionUser } from '@/lib/session';

export const REVIEW_KINDS = ['homework', 'speaking', 'writing'] as const;
export type ReviewKind = (typeof REVIEW_KINDS)[number];
export interface ReviewItem {
  id: string;
  person: { id: string; name: string };
  title: string;
  place: string;
  at: Date;
  task: string;
  text: string;
  link: string | null;
  file: { name: string; url: string } | null;
  voice: string | null;
  seconds: number | null;
  auto: { value: number; demo: boolean } | null;
}
const person = { select: { id: true, surname: true, name: true } } as const;
const task = { select: { ...TITLES, bodyUz: true, bodyRu: true, bodyEn: true, lesson: { select: TITLES } } } as const;

const waiting = (user: SessionUser) => {
  const mine = { user: studentScope(user) };
  return {
    homework: { ...mine, state: 'SUBMITTED' } satisfies Prisma.HomeworkSubmissionWhereInput,
    speaking: { ...mine, reviewedAt: null, fileKey: { not: null } } satisfies Prisma.RecordingWhereInput,
    writing: { ...mine, state: 'SUBMITTED' } satisfies Prisma.WritingWhereInput,
  };
};
export const countReviews = async (user: SessionUser): Promise<Record<ReviewKind, number>> => {
  const where = waiting(user);
  const [homework, speaking, writing] = await Promise.all([
    db().homeworkSubmission.count({ where: where.homework }),
    db().recording.count({ where: where.speaking }),
    db().writing.count({ where: where.writing }),
  ]);
  return { homework, speaking, writing };
};

/** The oldest work comes first, so nobody waits longer than needed. */
export const listReviews = async (user: SessionUser, kind: ReviewKind, locale: Locale, take = 20): Promise<ReviewItem[]> => {
  const where = waiting(user);
  const common = (row: {
    id: string;
    updatedAt: Date;
    user: { id: string; surname: string; name: string };
    task: Parameters<typeof titleOf>[0] & { bodyUz: string; bodyRu: string; bodyEn: string; lesson: Parameters<typeof titleOf>[0] | null };
  }) => ({
    id: row.id,
    person: { id: row.user.id, name: `${row.user.surname} ${row.user.name}` },
    title: titleOf(row.task, locale),
    place: row.task.lesson ? titleOf(row.task.lesson, locale) : '',
    at: row.updatedAt,
    task: pick(row.task, 'body', locale),
  });
  const none = { text: '', link: null, file: null, voice: null, seconds: null, auto: null };
  if (kind === 'homework') {
    const rows = await db().homeworkSubmission.findMany({
      where: where.homework,
      orderBy: { updatedAt: 'asc' },
      take,
      include: { assignment: task, user: person },
    });
    return rows.map((row) => ({
      ...none,
      ...common({ ...row, task: row.assignment }),
      text: row.text,
      link: row.link,
      file: row.fileKey ? { name: row.fileName ?? '', url: fileUrl(row.fileKey) } : null,
    }));
  }
  if (kind === 'speaking') {
    const rows = await db().recording.findMany({ where: where.speaking, orderBy: { createdAt: 'asc' }, take, include: { task, user: person } });
    return rows.map((row) => ({
      ...none,
      ...common(row),
      voice: mediaUrl(row.fileKey),
      seconds: row.seconds,
      auto: row.autoScore === null ? null : { value: row.autoScore, demo: row.demo },
    }));
  }
  const rows = await db().writing.findMany({ where: where.writing, orderBy: { updatedAt: 'asc' }, take, include: { task, user: person } });
  return rows.map((row) => ({ ...none, ...common(row), text: row.text }));
};
