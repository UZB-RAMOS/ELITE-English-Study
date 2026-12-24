import { dayKey, type EconomyConfig } from '@voyage/shared';
import type { Db } from './client';
import { remindEvents } from './events';
import { findBalanceMismatches } from './ledger';
import { notify } from './notifications';
import { expirePayments, remindPremium, remindTuition } from './payments';
import { closeSeasons } from './season';
import { settlePrix } from './typing';
import { getWordStats } from './vocabulary';

const DAY = 86_400_000;
const hourOf = (now: Date) => Math.floor((now.getTime() - Date.parse(`${dayKey(now)}T00:00:00+05:00`)) / 3_600_000);

/** The key holds the period. The first instance that writes it does the work; a failed run frees the key for the next try. */
const once = async (db: Db, key: string, work: () => Promise<object>): Promise<boolean> => {
  if (!(await db.jobRun.createMany({ data: [{ key }], skipDuplicates: true })).count) return false;
  try {
    await db.jobRun.update({ where: { key }, data: { report: await work() } });
    return true;
  } catch (error) {
    await db.jobRun.deleteMany({ where: { key } });
    throw error;
  }
};

/** Compares every cached balance with the ledger and reports differences to the admins. Old sessions and tokens are removed. */
export const runNightly = async (db: Db, now = new Date()) => {
  const day = dayKey(now);
  const mismatches = await findBalanceMismatches(db);
  const sessions = await db.session.deleteMany({ where: { expiresAt: { lt: now } } });
  const links = await db.telegramLink.deleteMany({ where: { expiresAt: { lt: new Date(now.getTime() - DAY) } } });
  const after = { mismatches: mismatches.length, users: mismatches.slice(0, 20).map((row) => `${row.userId}:${row.currency}`) };
  await db.auditLog.create({ data: { actorId: 'system', action: 'NIGHTLY_CHECK', targetType: 'Ledger', targetId: day, after } });
  if (mismatches.length)
    for (const { id: userId } of await db.user.findMany({ where: { role: 'SUPER_ADMIN', active: true }, select: { id: true } }))
      await notify(db, {
        userId,
        type: 'COIN',
        params: { state: 'MISMATCH', count: mismatches.length },
        href: '/admin/audit',
        key: `nightly:${day}:${userId}`,
      });
  return { mismatches: mismatches.length, sessions: sessions.count, links: links.count };
};

/** A daily hint for students who linked Telegram: how many words wait today. */
export const remindWords = async (db: Db, config: EconomyConfig, now = new Date()): Promise<number> => {
  const day = dayKey(now);
  let sent = 0;
  for (const { id: userId } of await db.user.findMany({ where: { role: 'STUDENT', active: true, telegramId: { not: null } }, select: { id: true } })) {
    const { left } = await getWordStats(db, userId, config, now);
    if (!left) continue;
    await notify(db, { userId, type: 'LESSON', params: { state: 'WORDS', count: left }, href: '/practice/flashcards', key: `words-due:${day}:${userId}` });
    sent += 1;
  }
  return sent;
};

export interface JobOptions {
  /** Daily word reminders are sent only when the Telegram bot is on. */
  telegram?: boolean;
}
/** Called every few minutes by every web instance. Returns the jobs that this call really did. */
export const runJobs = async (db: Db, config: EconomyConfig, { telegram = false }: JobOptions = {}, now = new Date()): Promise<string[]> => {
  const day = dayKey(now);
  const hour = hourOf(now);
  const done: string[] = [];
  const job = async (name: string, period: string, work: () => Promise<object>) => {
    if (await once(db, `${name}:${period}`, work)) done.push(name);
  };
  if (await closeSeasons(db, now)) done.push('season');
  if (await expirePayments(db, config, now)) done.push('payments');
  await job('events', `${day}T${hour}`, async () => ({ events: await remindEvents(db, now) }));
  await job('prix', day, async () => settlePrix(db, config, now).then(() => ({})));
  if (hour >= 3) await job('nightly', day, () => runNightly(db, now));
  if (hour >= 9) {
    await job('tuition', day, async () => ({ sent: await remindTuition(db, now) }));
    await job('premium', day, async () => ({ sent: await remindPremium(db, now) }));
    if (telegram) await job('words', day, async () => ({ sent: await remindWords(db, config, now) }));
  }
  return done;
};
