import { randomInt } from 'node:crypto';
import { dayKey, formatShortDate, paymentTransition, type EconomyConfig, type PaymentState } from '@voyage/shared';
import type { Staff } from './access';
import { audit } from './audit';
import type { Db, Tx } from './client';
import { DomainError } from './errors';
import type { Payment } from './generated/prisma/client';
import type { PaymentType } from './generated/prisma/enums';
import { lockUser } from './ledger';
import { notify } from './notifications';

export type PaymentRow = Payment;
const DAY = 86_400_000;
const months = (from: Date, to: Date): number => {
  const [a, b] = [dayKey(from), dayKey(to)];
  return (Number(b.slice(0, 4)) - Number(a.slice(0, 4))) * 12 + Number(b.slice(5, 7)) - Number(a.slice(5, 7)) + 1;
};
/** Tuition owed: every started month of every active group minus paid tuition. A negative balance is money paid ahead. */
export const owed = (enrollments: { createdAt: Date; group: { monthlySom: number } }[], paid: number, now: Date) => ({
  monthly: enrollments.reduce((sum, row) => sum + row.group.monthlySom, 0),
  balance: enrollments.reduce((sum, row) => sum + row.group.monthlySom * months(row.createdAt, now), 0) - paid,
});
export const getTuition = async (db: Db | Tx, userId: string, now = new Date()) => {
  const [enrollments, paid] = await Promise.all([
    db.enrollment.findMany({ where: { userId, active: true }, select: { createdAt: true, group: { select: { code: true, monthlySom: true } } } }),
    db.payment.aggregate({ where: { userId, type: 'TUITION', state: 'PAID' }, _sum: { amountSom: true } }),
  ]);
  const { monthly, balance } = owed(enrollments, paid._sum.amountSom ?? 0, now);
  return { monthly, due: Math.max(0, balance), credit: Math.max(0, -balance), groups: enrollments.map((row) => row.group.code) };
};
export const MIN_PAYMENT = 1_000;
export const MAX_PAYMENT = 50_000_000;
export const quickAmounts = ({ monthly, due }: { monthly: number; due: number }): number[] =>
  [...new Set([due, Math.round(due / 2 / 1000) * 1000, monthly, monthly * 3])].filter((amount) => amount >= MIN_PAYMENT).sort((a, b) => a - b);

export const planOf = (config: EconomyConfig, key: string | null | undefined) => config.premium.plans.find((plan) => plan.key === key);
const planDays = (config: EconomyConfig, payment: { plan: string | null }) => (planOf(config, payment.plan)?.months ?? 1) * 30;

export interface NewPayment {
  userId: string;
  type: PaymentType;
  plan?: string | null;
  provider: string;
  /** Tuition only. The price of Premium always comes from the server catalogue. */
  amountSom?: number;
  requestKey: string;
}
export const createPayment = (db: Db, input: NewPayment, config: EconomyConfig) =>
  db.$transaction(async (tx) => {
    const { userId, type, provider } = input;
    const requestKey = `${userId}:${input.requestKey}`;
    await lockUser(tx, userId);
    const repeated = await tx.payment.findUnique({ where: { requestKey } });
    if (repeated) return repeated;
    const plan = type === 'PREMIUM' ? planOf(config, input.plan) : null;
    if (plan === undefined) throw new DomainError('NOT_FOUND');
    const amountSom = plan ? plan.som : (input.amountSom ?? 0);
    if (!Number.isSafeInteger(amountSom) || amountSom < MIN_PAYMENT || amountSom > MAX_PAYMENT) throw new DomainError('INVALID_STATE');
    return tx.payment.create({ data: { userId, type, provider, requestKey, amountSom, plan: plan?.key ?? null } });
  });
export const setProviderRef = async (db: Db, paymentId: string, providerRef: string) => {
  await db.payment.updateMany({ where: { id: paymentId, providerRef: null }, data: { providerRef } });
};
/** The student gave up before paying. Money that arrives later is stored as REJECTED for reconciliation. */
export const cancelPayment = async (db: Db, userId: string, paymentId: string) => {
  const changed = await db.payment.updateMany({ where: { id: paymentId, userId, state: 'PENDING' }, data: { state: 'CANCELLED', closeReason: 'STUDENT' } });
  if (!changed.count) throw new DomainError('INVALID_STATE');
};

const freeReceipt = async (tx: Tx, now: Date) => {
  for (;;) {
    const receiptNo = `${dayKey(now).replaceAll('-', '')}-${String(randomInt(1_000_000)).padStart(6, '0')}`;
    if (!(await tx.payment.count({ where: { receiptNo } }))) return receiptNo;
  }
};
const applyPaid = async (tx: Tx, payment: Payment, config: EconomyConfig, now: Date) => {
  const { userId } = payment;
  if (payment.type === 'PREMIUM') {
    const saved = await tx.subscription.findUnique({ where: { userId } });
    const from = Math.max(now.getTime(), saved?.activeUntil.getTime() ?? 0);
    const data = { activeUntil: new Date(from + planDays(config, payment) * DAY), cancelled: false };
    await tx.subscription.upsert({ where: { userId }, create: { userId, ...data }, update: data });
    const shields = config.premium.shieldsPerMonth * (planDays(config, payment) / 30);
    if (shields) await tx.streakState.upsert({ where: { userId }, create: { userId, shields }, update: { shields: { increment: shields } } });
  }
  await notify(tx, { userId, type: 'TUITION', params: { state: 'PAID', som: payment.amountSom }, href: '/payments', key: `payment:${payment.id}` });
};
const undoPremium = async (tx: Tx, payment: Payment, config: EconomyConfig) => {
  const { userId } = payment;
  const saved = payment.type === 'PREMIUM' ? await tx.subscription.findUnique({ where: { userId } }) : null;
  if (saved)
    await tx.subscription.update({ where: { userId }, data: { activeUntil: new Date(saved.activeUntil.getTime() - planDays(config, payment) * DAY) } });
};

/** What a verified provider message says. Verification belongs to the provider adapter. */
export interface ProviderEvent {
  eventKey: string;
  providerRef: string;
  state: PaymentState;
  amountSom?: number;
}
export type WebhookOutcome = 'APPLIED' | 'REPEATED' | 'REJECTED' | 'UNKNOWN' | 'WRONG_AMOUNT';
/** The only place where a payment becomes paid. The raw message is always stored, also when it changes nothing. */
export const applyProviderEvent = (
  db: Db,
  provider: string,
  event: ProviderEvent,
  payload: string,
  config: EconomyConfig,
  now = new Date(),
): Promise<WebhookOutcome> =>
  db.$transaction(async (tx) => {
    const found = await tx.payment.findFirst({ where: { provider, providerRef: event.providerRef }, select: { id: true, userId: true } });
    if (found) await lockUser(tx, found.userId);
    const payment = found && (await tx.payment.findUniqueOrThrow({ where: { id: found.id } }));
    const added = await tx.paymentWebhook.createMany({
      data: [{ provider, eventKey: event.eventKey, payload: payload.slice(0, 20_000), outcome: 'RECEIVED', paymentId: payment?.id }],
      skipDuplicates: true,
    });
    if (!added.count) return 'REPEATED';
    let outcome: WebhookOutcome = 'UNKNOWN';
    if (payment) {
      const step = paymentTransition(payment.state, event.state);
      if (step === 'same') outcome = 'REPEATED';
      else if (step === 'reject') outcome = 'REJECTED';
      else if (event.state === 'PAID' && event.amountSom !== payment.amountSom) outcome = 'WRONG_AMOUNT';
      else {
        outcome = 'APPLIED';
        await tx.payment.update({
          where: { id: payment.id },
          data: {
            state: event.state,
            ...(event.state === 'PAID' && { paidAt: now, receiptNo: await freeReceipt(tx, now) }),
            ...(event.state === 'CANCELLED' && { closeReason: 'PROVIDER' }),
          },
        });
        if (event.state === 'PAID') await applyPaid(tx, payment, config, now);
        if (event.state === 'REFUNDED') await undoPremium(tx, payment, config);
      }
    }
    await tx.paymentWebhook.update({ where: { provider_eventKey: { provider, eventKey: event.eventKey } }, data: { outcome } });
    return outcome;
  });

/** Unfinished checkouts close after a day, so the history never fills with payments that wait forever. */
export const expirePayments = async (db: Db, config: EconomyConfig, now = new Date()): Promise<number> =>
  (
    await db.payment.updateMany({
      where: { state: 'PENDING', createdAt: { lt: new Date(now.getTime() - config.payments.pendingHours * 3_600_000) } },
      data: { state: 'CANCELLED', closeReason: 'EXPIRED' },
    })
  ).count;

export const isPremium = async (db: Db | Tx, userId: string, now = new Date()): Promise<boolean> =>
  (await db.subscription.count({ where: { userId, activeUntil: { gt: now } } })) > 0;
export const getPremium = async (db: Db | Tx, userId: string, now = new Date()) => {
  const row = await db.subscription.findUnique({ where: { userId }, select: { activeUntil: true, cancelled: true } });
  return row && { until: row.activeUntil, cancelled: row.cancelled, active: row.activeUntil > now };
};
/** Nothing is charged automatically, so the student hears about the end three days before it, once per paid period. */
export const remindPremium = async (db: Db, now = new Date()): Promise<number> => {
  const ending = await db.subscription.findMany({ where: { cancelled: false, activeUntil: { gt: now, lt: new Date(now.getTime() + 3 * DAY) } } });
  for (const { userId, activeUntil } of ending)
    await notify(db, {
      userId,
      type: 'TUITION',
      params: { state: 'PREMIUM_END', date: formatShortDate(activeUntil) },
      href: '/payments',
      key: `premium-end:${userId}:${dayKey(activeUntil)}`,
    });
  return ending.length;
};
/** Paid time stays active; only the renewal reminder stops. */
export const cancelPremium = async (db: Db, userId: string) => {
  if (!(await db.subscription.updateMany({ where: { userId, cancelled: false, activeUntil: { gt: new Date() } }, data: { cancelled: true } })).count)
    throw new DomainError('INVALID_STATE');
};
/** On the days chosen by a branch every student with a debt gets one message with the amount. */
export const remindTuition = async (db: Db, now = new Date()): Promise<number> => {
  const day = dayKey(now);
  const students = await db.user.findMany({
    where: { role: 'STUDENT', active: true, branch: { reminderDays: { has: Number(day.slice(8)) } }, enrollments: { some: { active: true } } },
    select: { id: true },
  });
  let sent = 0;
  for (const { id: userId } of students) {
    const { due } = await getTuition(db, userId, now);
    if (!due) continue;
    await notify(db, { userId, type: 'TUITION', params: { state: 'DUE', som: due }, href: '/payments', key: `tuition:${day}:${userId}` });
    sent += 1;
  }
  return sent;
};

const assertPays = async (tx: Tx, staff: Staff, userId: string) => {
  const inBranch = staff.role === 'BRANCH_ADMIN' && staff.branchId && (await tx.user.count({ where: { id: userId, branchId: staff.branchId } }));
  if (staff.role !== 'SUPER_ADMIN' && !inBranch) throw new DomainError('NOT_ALLOWED');
};
/** Cash or bank payment that staff recorded by hand. */
export const recordManualPayment = (
  db: Db,
  staff: Staff,
  input: { userId: string; amountSom: number; note: string; requestKey: string },
  config: EconomyConfig,
  now = new Date(),
) =>
  db.$transaction(async (tx) => {
    const { userId, amountSom, note } = input;
    await assertPays(tx, staff, userId);
    const requestKey = `manual:${staff.id}:${input.requestKey}`;
    await lockUser(tx, userId);
    if (await tx.payment.count({ where: { requestKey } })) return;
    const payment = await tx.payment.create({
      data: { userId, type: 'TUITION', provider: 'manual', amountSom, requestKey, state: 'PAID', paidAt: now, receiptNo: await freeReceipt(tx, now) },
    });
    await applyPaid(tx, payment, config, now);
    await audit(tx, { actorId: staff.id, action: 'MANUAL_PAYMENT', targetType: 'Payment', targetId: payment.id, after: { amountSom, note } });
  });
/** Marks a refund that was already made in the provider's own office. This code never moves money. */
export const markRefunded = (db: Db, staff: Staff, paymentId: string, note: string, config: EconomyConfig) =>
  db.$transaction(async (tx) => {
    if (staff.role !== 'SUPER_ADMIN') throw new DomainError('NOT_ALLOWED');
    const changed = await tx.payment.updateMany({ where: { id: paymentId, state: 'PAID' }, data: { state: 'REFUNDED' } });
    if (!changed.count) throw new DomainError('INVALID_STATE');
    await undoPremium(tx, await tx.payment.findUniqueOrThrow({ where: { id: paymentId } }), config);
    await audit(tx, { actorId: staff.id, action: 'REFUNDED', targetType: 'Payment', targetId: paymentId, after: { note } });
  });
