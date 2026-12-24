import { randomInt } from 'node:crypto';
import { dayKey, THEME_SKUS, type EconomyConfig } from '@voyage/shared';
import type { Db, Tx } from './client';
import { DomainError } from './errors';
import type { PurchaseState, ThemeKey } from './generated/prisma/enums';
import { lockUser, postLedger } from './ledger';

export const SHIELD_SKU = 'streak-shield';
const ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const purchaseCode = () => Array.from({ length: 5 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');
const monthStart = (now: Date) => new Date(`${dayKey(now).slice(0, 7)}-01T00:00:00+05:00`);
/** Bought once and kept: hero items, themes and stickers. */
const KEPT = ['HERO_ITEM', 'STYLE'];
const themeOf = (sku: string) => (Object.entries(THEME_SKUS).find(([, value]) => value === sku)?.[0] ?? null) as ThemeKey | null;

const freeCode = async (tx: Tx) => {
  for (;;) {
    const code = purchaseCode();
    if (!(await tx.purchase.findUnique({ where: { code }, select: { id: true } }))) return code;
  }
};

export interface BuyInput {
  userId: string;
  productId: string;
  requestKey: string;
  now?: Date;
}

/** Coin debit, stock decrement and purchase code succeed or fail together. A repeated requestKey returns the first purchase. */
export const buyProduct = (db: Db, input: BuyInput, config: EconomyConfig) =>
  db.$transaction(async (tx) => {
    const { userId, productId, now = new Date() } = input;
    const requestKey = `${userId}:${input.requestKey}`;
    await lockUser(tx, userId);
    const repeated = await tx.purchase.findUnique({ where: { requestKey } });
    if (repeated) return repeated;

    const product = await tx.product.findFirst({ where: { id: productId, active: true } });
    if (!product) throw new DomainError('NOT_FOUND');
    const user = await tx.user.findUniqueOrThrow({ where: { id: userId }, select: { level: true } });
    if (user.level < product.minLevel) throw new DomainError('LEVEL_TOO_LOW');

    const isShield = product.sku === SHIELD_SKU;
    const price = isShield ? config.streak.shieldPrice : product.price;
    const bought = { userId, productId, state: { not: 'CANCELLED' as const } };
    if (KEPT.includes(product.kind) && (await tx.purchase.count({ where: bought }))) throw new DomainError('ALREADY_OWNED');
    if (isShield) {
      const thisMonth = await tx.purchase.count({ where: { ...bought, createdAt: { gte: monthStart(now) } } });
      if (thisMonth >= config.streak.shieldMonthlyLimit) throw new DomainError('MONTHLY_LIMIT');
    }

    let preorder = false;
    if (product.stock !== null) {
      const taken = await tx.product.updateMany({ where: { id: productId, stock: { gt: 0 } }, data: { stock: { decrement: 1 } } });
      if (taken.count === 0 && !product.preorder) throw new DomainError('OUT_OF_STOCK');
      preorder = taken.count === 0;
    }
    const purchase = await tx.purchase.create({
      data: {
        userId,
        productId,
        requestKey,
        price,
        preorder,
        code: await freeCode(tx),
        createdAt: now,
        state: product.kind === 'PHYSICAL' ? 'ACCEPTED' : 'HANDED_OVER',
      },
    });
    const source = { sourceType: 'Purchase', sourceId: purchase.id };
    await postLedger(tx, { userId, currency: 'COIN', amount: -price, reason: 'PURCHASE', key: `purchase:${purchase.id}`, ...source });
    if (isShield) await tx.streakState.upsert({ where: { userId }, create: { userId, shields: 1 }, update: { shields: { increment: 1 } } });
    const theme = themeOf(product.sku);
    if (theme) await tx.themeUnlock.createMany({ data: [{ userId, theme }], skipDuplicates: true });
    return purchase;
  });

/** Only orders that were not handed over can be cancelled; coins and stock come back exactly once. */
export const cancelPurchase = (db: Db, purchaseId: string, actorId: string, from: PurchaseState[] = ['ACCEPTED', 'READY']) =>
  db.$transaction(async (tx) => {
    const purchase = await tx.purchase.findUnique({ where: { id: purchaseId } });
    if (!purchase) throw new DomainError('NOT_FOUND');
    await lockUser(tx, purchase.userId);
    const changed = await tx.purchase.updateMany({ where: { id: purchaseId, state: { in: from } }, data: { state: 'CANCELLED' } });
    if (changed.count === 0) throw new DomainError('INVALID_STATE');
    if (!purchase.preorder) {
      await tx.product.updateMany({ where: { id: purchase.productId, stock: { not: null } }, data: { stock: { increment: 1 } } });
    }
    await postLedger(tx, {
      userId: purchase.userId,
      currency: 'COIN',
      amount: purchase.price,
      reason: 'REFUND',
      actorId,
      key: `refund:${purchaseId}`,
      sourceType: 'Purchase',
      sourceId: purchaseId,
    });
  });

/** ELITE and ESKI belong to everyone, the others are bought in the shop. */
export const getThemes = async (db: Db | Tx, userId: string): Promise<ThemeKey[]> => [
  'ELITE',
  'ESKI',
  ...(await db.themeUnlock.findMany({ where: { userId }, orderBy: { createdAt: 'asc' } })).map((row) => row.theme),
];
export const getStickers = async (db: Db | Tx, userId: string): Promise<string[]> =>
  (
    await db.purchase.findMany({
      where: { userId, state: { not: 'CANCELLED' }, product: { kind: 'STYLE', sku: { startsWith: 'sticker-' } } },
      orderBy: { createdAt: 'asc' },
      select: { product: { select: { sku: true } } },
    })
  ).map((row) => row.product.sku);
