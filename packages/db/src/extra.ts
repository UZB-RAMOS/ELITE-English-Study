import { formatShortDate, formatTime } from '@voyage/shared';
import { assertTeaches, type Staff } from './access';
import { audit } from './audit';
import type { Db } from './client';
import { DomainError } from './errors';
import { lockUser } from './ledger';
import { notify } from './notifications';

const OPEN = ['REQUESTED', 'APPROVED'] as const;
export const MAX_OPEN_CLASSES = 3;
/** The student asks for a lesson about a topic; a teacher answers with a yes or a no. */
export const requestExtraClass = (db: Db, userId: string, input: { topic: string; startsAt: Date }, now = new Date()) =>
  db.$transaction(async (tx) => {
    await lockUser(tx, userId);
    if (input.startsAt <= now) throw new DomainError('TOO_LATE');
    const open = await tx.extraClass.findMany({ where: { userId, state: { in: [...OPEN] }, startsAt: { gt: now } } });
    if (open.length >= MAX_OPEN_CLASSES) throw new DomainError('DAILY_LIMIT');
    if (open.some((row) => Math.abs(row.startsAt.getTime() - input.startsAt.getTime()) < 3_600_000)) throw new DomainError('TIME_CONFLICT');
    return tx.extraClass.create({ data: { userId, ...input }, select: { id: true } });
  });
export const cancelExtraClass = async (db: Db, userId: string, id: string) => {
  const changed = await db.extraClass.updateMany({ where: { id, userId, state: { in: [...OPEN] } }, data: { state: 'CANCELLED' } });
  if (!changed.count) throw new DomainError('INVALID_STATE');
};
export const answerExtraClass = (db: Db, staff: Staff, id: string, input: { state: 'APPROVED' | 'DECLINED' | 'DONE'; reply: string }) =>
  db.$transaction(async (tx) => {
    const row = await tx.extraClass.findUnique({ where: { id } });
    if (!row) throw new DomainError('NOT_FOUND');
    await assertTeaches(tx, staff, row.userId);
    if (row.state !== (input.state === 'DONE' ? 'APPROVED' : 'REQUESTED')) throw new DomainError('INVALID_STATE');
    await tx.extraClass.update({ where: { id }, data: { ...input, teacherId: staff.id } });
    await audit(tx, { actorId: staff.id, action: input.state, targetType: 'ExtraClass', targetId: id, before: { state: row.state }, after: input });
    if (input.state === 'DONE') return;
    const params = { state: `CLASS_${input.state}`, topic: row.topic, date: `${formatShortDate(row.startsAt)}, ${formatTime(row.startsAt)}` };
    await notify(tx, { userId: row.userId, type: 'LESSON', params, href: '/extra-class', key: `extra:${id}:${input.state}` });
  });
