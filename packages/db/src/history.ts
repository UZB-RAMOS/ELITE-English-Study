import { titleOf, TITLES, type Locale, type Titles } from '@voyage/shared';
import type { Db } from './client';
import type { Currency } from './generated/prisma/enums';

/** One month of changes of one wallet, newest first, with the group, lesson, order or teacher that explains each entry. */
export const getHistory = async (db: Db, userId: string, currency: Currency, month: string, locale: Locale) => {
  const [year, number] = month.split('-').map(Number) as [number, number];
  const from = new Date(`${month}-01T00:00:00+05:00`);
  const next = number === 12 ? `${year + 1}-01` : `${year}-${String(number + 1).padStart(2, '0')}`;
  const rows = await db.ledgerEntry.findMany({
    where: { userId, currency, createdAt: { gte: from, lt: new Date(`${next}-01T00:00:00+05:00`) } },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    select: { id: true, amount: true, reason: true, note: true, createdAt: true, sourceType: true, sourceId: true, actorId: true },
  });
  const ids = (type: string) => rows.filter((row) => row.sourceType === type && row.sourceId).map((row) => row.sourceId!);
  const where = (type: string) => ({ where: { id: { in: ids(type) } } });
  const [sessions, actors, purchases, lessons, modules, tasks] = await Promise.all([
    db.lessonSession.findMany({ ...where('LessonSession'), select: { id: true, group: { select: { code: true } } } }),
    db.user.findMany({
      where: { id: { in: rows.filter((row) => row.reason === 'TEACHER' && row.actorId).map((row) => row.actorId!) } },
      select: { id: true, surname: true, name: true },
    }),
    db.purchase.findMany({ ...where('Purchase'), select: { id: true, product: { select: TITLES } } }),
    db.lesson.findMany({ ...where('Lesson'), select: { id: true, ...TITLES } }),
    db.module.findMany({ ...where('Module'), select: { id: true, ...TITLES } }),
    db.practiceTask.findMany({ ...where('PracticeTask'), select: { id: true, ...TITLES } }),
  ]);
  const titled = (list: (Titles & { id: string })[]) => list.map((row) => [row.id, titleOf(row, locale)] as const);
  const detail = new Map<string, string>([
    ...sessions.map((row) => [row.id, row.group.code] as const),
    ...purchases.map((row) => [row.id, titleOf(row.product, locale)] as const),
    ...titled(lessons),
    ...titled(modules),
    ...titled(tasks),
  ]);
  const actor = new Map(actors.map((row) => [row.id, `${row.surname} ${row.name}`]));
  return {
    total: rows.reduce((sum, row) => sum + row.amount, 0),
    entries: rows.map((row) => ({
      id: row.id,
      amount: row.amount,
      reason: row.reason,
      at: row.createdAt,
      detail: [(row.actorId && row.reason === 'TEACHER' && actor.get(row.actorId)) || (row.sourceId && detail.get(row.sourceId)), row.note]
        .filter(Boolean)
        .join(' · '),
    })),
  };
};
