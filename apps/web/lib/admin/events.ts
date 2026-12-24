import { TITLES } from '@voyage/shared';
import { db } from '@/lib/db';
import type { SessionUser } from '@/lib/session';

/** Events without a branch belong to everybody; the rest only to the staff of that branch. */
const eventScope = (user: SessionUser) => (user.role === 'SUPER_ADMIN' ? {} : { OR: [{ branchId: null }, { branchId: user.branchId ?? '-' }] });
const clubScope = (user: SessionUser) => (user.role === 'SUPER_ADMIN' ? {} : { branchId: user.branchId ?? '-' });
const people = {
  branch: { select: { name: true } },
  registrations: { orderBy: { createdAt: 'asc' }, include: { user: { select: { id: true, login: true, surname: true, name: true } } } },
} as const;
export const findEvent = (user: SessionUser, id: string) => db().event.findFirst({ where: { id, ...eventScope(user) }, include: people });
export const findClub = (user: SessionUser, id: string) => db().club.findFirst({ where: { id, ...clubScope(user) }, include: people });
export const listEvents = (user: SessionUser) =>
  Promise.all([
    db().event.findMany({
      where: eventScope(user),
      orderBy: { startsAt: 'desc' },
      take: 100,
      select: { id: true, ...TITLES, startsAt: true, _count: { select: { registrations: true } } },
    }),
    db().club.findMany({
      where: clubScope(user),
      orderBy: { titleUz: 'asc' },
      select: { id: true, ...TITLES, capacity: true, _count: { select: { registrations: true } } },
    }),
  ]);
