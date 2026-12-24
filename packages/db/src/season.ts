import type { Titles } from '@voyage/shared';
import { assertSuper, type Staff } from './access';
import { audit } from './audit';
import type { Db, Tx } from './client';
import { DomainError } from './errors';
import { lockUser, postLedger } from './ledger';
import { notify } from './notifications';
import { getTop } from './rating';

export const getSeason = (db: Db | Tx, now = new Date()) =>
  db.season.findFirst({ where: { closedAt: null, startsAt: { lte: now }, endsAt: { gt: now } }, orderBy: { number: 'desc' } });
export const getLastSeason = (db: Db) =>
  db.season.findFirst({
    where: { closedAt: { not: null } },
    orderBy: { number: 'desc' },
    include: { results: { orderBy: { rank: 'asc' }, take: 3, include: { user: { select: { id: true, publicName: true } } } } },
  });

/**
 * Closes every season whose time is over. Safe to run at any moment and on several instances:
 * the first transaction claims the season, and each prize has its own ledger key.
 */
export const closeSeasons = async (db: Db, now = new Date()): Promise<number> => {
  const due = await db.season.findMany({ where: { closedAt: null, endsAt: { lte: now } }, orderBy: { number: 'asc' } });
  let closed = 0;
  for (const season of due) {
    const places = await getTop(db, 'SEASON', { season }, 1000);
    closed += await db.$transaction(
      async (tx) => {
        if (!(await tx.season.updateMany({ where: { id: season.id, closedAt: null }, data: { closedAt: now } })).count) return 0;
        for (const { userId, rank, score } of [...places].sort((a, b) => (a.userId < b.userId ? -1 : 1))) {
          const prize = season.prizes[rank - 1] ?? 0;
          await tx.seasonResult.create({ data: { seasonId: season.id, userId, rank, xp: score, prize } });
          if (!prize) continue;
          await lockUser(tx, userId);
          const key = `season:${season.id}:${userId}`;
          await postLedger(tx, { userId, currency: 'COIN', amount: prize, reason: 'SEASON', key, sourceType: 'Season', sourceId: season.id });
          const params = { number: season.number, place: rank, coins: prize };
          await notify(tx, { userId, type: 'SEASON', params, href: '/leaderboard?tab=season', key });
        }
        return 1;
      },
      { timeout: 60_000 },
    );
  }
  return closed;
};

export interface SeasonInput extends Titles {
  startsAt: Date;
  endsAt: Date;
  prizes: number[];
}
/** Seasons never overlap, so "the current season" always has one meaning. A closed season cannot be changed. */
export const saveSeason = (db: Db, staff: Staff, id: string | null, input: SeasonInput) =>
  db.$transaction(async (tx) => {
    assertSuper(staff);
    if (input.endsAt <= input.startsAt) throw new DomainError('INVALID_STATE');
    const before = id ? await tx.season.findUnique({ where: { id } }) : null;
    if (id && !before) throw new DomainError('NOT_FOUND');
    if (before?.closedAt) throw new DomainError('INVALID_STATE');
    const overlap = { startsAt: { lt: input.endsAt }, endsAt: { gt: input.startsAt }, ...(id && { id: { not: id } }) };
    if (await tx.season.count({ where: overlap })) throw new DomainError('TIME_CONFLICT');
    const number = before?.number ?? ((await tx.season.aggregate({ _max: { number: true } }))._max.number ?? 0) + 1;
    const row = id ? await tx.season.update({ where: { id }, data: input }) : await tx.season.create({ data: { ...input, number } });
    await audit(tx, { actorId: staff.id, action: id ? 'UPDATE' : 'CREATE', targetType: 'Season', targetId: row.id, before, after: input });
    return row.id;
  });
