import { dayStart } from '@voyage/shared';
import type { Db, Tx } from './client';
import { DomainError } from './errors';
import type { Currency, LedgerReason } from './generated/prisma/enums';

export interface LedgerInput {
  userId: string;
  currency: Currency;
  amount: number;
  reason: LedgerReason;
  /** Unique per real-world event, e.g. `attendance:<sessionId>:<userId>`. A repeat changes nothing. */
  key: string;
  sourceType?: string;
  sourceId?: string;
  note?: string;
  actorId?: string;
}

/** The only way to change a balance. Must run inside a transaction. Returns false for a repeated key. */
export const postLedger = async (tx: Tx, input: LedgerInput): Promise<boolean> => {
  if (!Number.isSafeInteger(input.amount)) throw new Error(`Ledger amount must be an integer: ${input.amount}`);
  if (input.amount === 0) return false;
  const inserted = await tx.ledgerEntry.createMany({ data: [input], skipDuplicates: true });
  if (inserted.count === 0) return false;
  if (input.amount > 0) {
    await tx.$executeRaw`
      INSERT INTO "Wallet" ("id", "userId", "currency", "balance", "updatedAt")
      VALUES (gen_random_uuid()::text, ${input.userId}, ${input.currency}::"Currency", ${input.amount}, now())
      ON CONFLICT ("userId", "currency") DO UPDATE SET "balance" = "Wallet"."balance" + EXCLUDED."balance", "updatedAt" = now()`;
    return true;
  }
  const spent = await tx.wallet.updateMany({
    where: { userId: input.userId, currency: input.currency, balance: { gte: -input.amount } },
    data: { balance: { increment: input.amount } },
  });
  if (spent.count === 0) throw new DomainError('INSUFFICIENT_BALANCE');
  return true;
};

/** Coins still allowed today from one source. Call it after `lockUser`, so two requests cannot both use the rest. */
export const coinsLeftToday = async (tx: Tx, userId: string, reason: LedgerReason, cap: number, now = new Date()): Promise<number> => {
  const { _sum } = await tx.ledgerEntry.aggregate({ where: { userId, reason, currency: 'COIN', createdAt: { gte: dayStart(now) } }, _sum: { amount: true } });
  return Math.max(0, cap - (_sum.amount ?? 0));
};

export const getBalances = async (db: Db | Tx, userId: string): Promise<Record<Currency, number>> => {
  const balances: Record<Currency, number> = { COIN: 0, XP: 0, BATTLE_BOLT: 0 };
  for (const wallet of await db.wallet.findMany({ where: { userId } })) balances[wallet.currency] = wallet.balance;
  return balances;
};

export interface BalanceMismatch {
  userId: string;
  currency: Currency;
  cached: number;
  ledger: number;
}

/** Nightly check: every cached balance must equal its ledger sum. */
export const findBalanceMismatches = (db: Db | Tx): Promise<BalanceMismatch[]> => db.$queryRaw<BalanceMismatch[]>`
  SELECT COALESCE(w."userId", l."userId") AS "userId", COALESCE(w."currency", l."currency")::text AS "currency",
         COALESCE(w."balance", 0)::int AS "cached", COALESCE(l."total", 0)::int AS "ledger"
  FROM "Wallet" w
  FULL JOIN (SELECT "userId", "currency", SUM("amount") AS "total" FROM "LedgerEntry" GROUP BY 1, 2) l
    ON l."userId" = w."userId" AND l."currency" = w."currency"
  WHERE COALESCE(w."balance", 0) <> COALESCE(l."total", 0)`;

/** Serialises everything one student does with money or limits. Always taken first, so the lock order is fixed. */
export const lockUser = async (tx: Tx, userId: string): Promise<void> => {
  const rows = await tx.$queryRaw<unknown[]>`SELECT 1 FROM "User" WHERE "id" = ${userId} FOR UPDATE`;
  if (rows.length === 0) throw new DomainError('NOT_FOUND');
};
