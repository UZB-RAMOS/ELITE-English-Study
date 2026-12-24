import { dayKey, formatShortDate, formatTime, TITLES, weekdayIndex, type Titles } from '@voyage/shared';
import { isStaff, type Staff } from './access';
import { audit } from './audit';
import type { Db, Tx } from './client';
import { DomainError } from './errors';
import { notify } from './notifications';

const titlesOf = ({ titleUz, titleRu, titleEn }: Titles): Titles => ({ titleUz, titleRu, titleEn });
const when = (date: Date) => `${formatShortDate(date)}, ${formatTime(date)}`;

/** The row lock makes "last free place" safe when several students press the button together. */
const lockRow = async (tx: Tx, table: 'Event' | 'Club', id: string) => {
  const rows =
    table === 'Event'
      ? await tx.$queryRaw<unknown[]>`SELECT 1 FROM "Event" WHERE "id" = ${id} FOR UPDATE`
      : await tx.$queryRaw<unknown[]>`SELECT 1 FROM "Club" WHERE "id" = ${id} FOR UPDATE`;
  if (!rows.length) throw new DomainError('NOT_FOUND');
};

export const joinEvent = (db: Db, userId: string, eventId: string, now = new Date()) =>
  db.$transaction(async (tx) => {
    await lockRow(tx, 'Event', eventId);
    const event = await tx.event.findUniqueOrThrow({ where: { id: eventId }, include: { _count: { select: { registrations: true } } } });
    if (event.startsAt <= now) throw new DomainError('INVALID_STATE');
    if (await tx.eventRegistration.count({ where: { eventId, userId } })) throw new DomainError('ALREADY_DONE');
    if (event.capacity !== null && event._count.registrations >= event.capacity) throw new DomainError('NO_PLACES');
    await tx.eventRegistration.create({ data: { eventId, userId } });
    await notify(tx, { userId, type: 'EVENT', params: { state: 'JOINED', ...titlesOf(event), date: when(event.startsAt) }, href: '/events' });
  });
export const leaveEvent = async (db: Db, userId: string, eventId: string, now = new Date()) => {
  const removed = await db.eventRegistration.deleteMany({ where: { userId, eventId, event: { startsAt: { gt: now } } } });
  if (!removed.count) throw new DomainError('INVALID_STATE');
};
/** A teacher or an admin marks who came. Events of one branch are closed to the staff of the others. */
export const markEventAttendance = (db: Db, staff: Staff, eventId: string, userId: string, attended: boolean) =>
  db.$transaction(async (tx) => {
    const event = await tx.event.findUnique({ where: { id: eventId }, select: { branchId: true } });
    if (!event || !isStaff(staff.role) || (staff.role !== 'SUPER_ADMIN' && event.branchId && event.branchId !== staff.branchId))
      throw new DomainError('NOT_ALLOWED');
    const where = { eventId_userId: { eventId, userId } };
    const before = await tx.eventRegistration.findUnique({ where });
    if (!before) throw new DomainError('NOT_FOUND');
    await tx.eventRegistration.update({ where, data: { attended } });
    const change = { before: { attended: before.attended }, after: { userId, attended } };
    await audit(tx, { actorId: staff.id, action: 'EVENT_ATTENDANCE', targetType: 'Event', targetId: eventId, ...change });
  });

export const joinClub = (db: Db, userId: string, clubId: string) =>
  db.$transaction(async (tx) => {
    await lockRow(tx, 'Club', clubId);
    const club = await tx.club.findUniqueOrThrow({ where: { id: clubId }, include: { _count: { select: { registrations: true } } } });
    if (await tx.clubRegistration.count({ where: { clubId, userId } })) throw new DomainError('ALREADY_DONE');
    if (club._count.registrations >= club.capacity) throw new DomainError('NO_PLACES');
    await tx.clubRegistration.create({ data: { clubId, userId } });
    const params = { state: 'JOINED', ...titlesOf(club), date: when(nextSession(club)) };
    await notify(tx, { userId, type: 'EVENT', params, href: '/events?tab=clubs' });
  });
export const leaveClub = async (db: Db, userId: string, clubId: string) => {
  if (!(await db.clubRegistration.deleteMany({ where: { userId, clubId } })).count) throw new DomainError('INVALID_STATE');
};

/** The closest future meeting of a weekly club. */
export const nextSession = (club: { weekday: number; startTime: string }, now = new Date()): Date => {
  for (let offset = 0; ; offset += 1) {
    const day = new Date(now.getTime() + offset * 86_400_000);
    const at = new Date(`${dayKey(day)}T${club.startTime}:00+05:00`);
    if (weekdayIndex(day) === club.weekday && at > now) return at;
  }
};

/** One reminder in the last 24 hours before an event. `remindedAt` keeps it single. */
export const remindEvents = async (db: Db, now = new Date()): Promise<number> => {
  const soon = { remindedAt: null, startsAt: { gt: now, lt: new Date(now.getTime() + 86_400_000) } };
  const events = await db.event.findMany({ where: soon, select: { id: true, startsAt: true, ...TITLES, registrations: { select: { userId: true } } } });
  for (const event of events) {
    const params = { state: 'SOON', ...titlesOf(event), date: when(event.startsAt) };
    for (const { userId } of event.registrations) await notify(db, { userId, type: 'EVENT', params, href: '/events', key: `event-soon:${event.id}:${userId}` });
    await db.event.update({ where: { id: event.id }, data: { remindedAt: now } });
  }
  return events.length;
};
