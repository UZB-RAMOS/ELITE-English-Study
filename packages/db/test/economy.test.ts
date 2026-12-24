import { randomUUID } from 'node:crypto';
import { economyConfig as eco } from '@voyage/shared';
import { afterAll, beforeEach, describe, expect, inject, it } from 'vitest';
import { buyProduct, cancelPurchase, createDb, DomainError, findBalanceMismatches, getBalances, postLedger, runJobs, SHIELD_SKU } from '../src';

const db = createDb(inject('isolatedUrl'));
afterAll(() => db.$disconnect());

const newUser = (level = 1) => {
  const login = randomUUID();
  return db.user.create({
    data: { login, loginKey: login, passwordHash: 'x', surname: 'Demo', name: 'Student', nameKey: 'demo student', publicName: 'Student D.', level },
  });
};
const give = (userId: string, amount: number, key: string = randomUUID()) =>
  db.$transaction((tx) => postLedger(tx, { userId, currency: 'COIN', amount, reason: 'TEACHER', key }));
interface ProductInput {
  price: number;
  stock?: number | null;
  kind?: 'PHYSICAL' | 'HERO_ITEM' | 'DIGITAL';
  preorder?: boolean;
  minLevel?: number;
}
const newProduct = (data: ProductInput) =>
  db.product.create({ data: { sku: randomUUID(), kind: 'PHYSICAL', titleUz: 'Demo', titleRu: 'Demo', titleEn: 'Demo', art: 'box', ...data } });
const codes = (results: PromiseSettledResult<unknown>[]) =>
  results.map((r) => (r.status === 'fulfilled' ? 'OK' : r.reason instanceof DomainError ? r.reason.code : String(r.reason))).sort();
const coin = async (userId: string) => (await getBalances(db, userId)).COIN;
const stock = async (id: string) => (await db.product.findUniqueOrThrow({ where: { id } })).stock;

let userId: string;
beforeEach(async () => {
  userId = (await newUser()).id;
});

describe('ledger', () => {
  it('applies one key once, even when 20 requests race', async () => {
    const results = await Promise.all(Array.from({ length: 20 }, () => give(userId, 7, `race:${userId}`)));
    expect(results.filter(Boolean)).toHaveLength(1);
    expect(await coin(userId)).toBe(7);
  });

  it('never goes negative and rolls the entry back', async () => {
    await give(userId, 5);
    await expect(give(userId, -6)).rejects.toMatchObject({ code: 'INSUFFICIENT_BALANCE' });
    expect(await db.ledgerEntry.count({ where: { userId } })).toBe(1);
  });

  it('is append-only in the database itself', async () => {
    await give(userId, 5);
    await expect(db.ledgerEntry.updateMany({ where: { userId }, data: { amount: 500 } })).rejects.toThrow(/append-only/);
    await expect(db.ledgerEntry.deleteMany({ where: { userId } })).rejects.toThrow(/append-only/);
  });

  it('keeps cached balances equal to the ledger under concurrent traffic, and reports tampering', async () => {
    await give(userId, 50);
    await Promise.allSettled(Array.from({ length: 40 }, (_, i) => give(userId, i % 3 === 0 ? -((i % 17) + 1) : (i % 11) + 1)));
    expect(await findBalanceMismatches(db)).toEqual([]);
    const before = await coin(userId);
    await db.wallet.updateMany({ where: { userId }, data: { balance: before + 1 } });
    expect(await findBalanceMismatches(db)).toEqual([{ userId, currency: 'COIN', cached: before + 1, ledger: before }]);
    await db.wallet.updateMany({ where: { userId }, data: { balance: before } });
  });
});

describe('shop', () => {
  const buy = (productId: string, user = userId, requestKey: string = randomUUID()) => buyProduct(db, { userId: user, productId, requestKey }, eco);

  it('cannot spend the same coins twice', async () => {
    await give(userId, 100);
    const product = await newProduct({ price: 30, stock: 50 });
    const results = await Promise.allSettled(Array.from({ length: 10 }, () => buy(product.id)));
    expect(codes(results)).toEqual([...Array(7).fill('INSUFFICIENT_BALANCE'), ...Array(3).fill('OK')]);
    expect(await coin(userId)).toBe(10);
    expect(await stock(product.id)).toBe(47);
  });

  it('sells the last item to exactly one of many buyers', async () => {
    const product = await newProduct({ price: 10, stock: 1 });
    const buyers = await Promise.all(Array.from({ length: 8 }, () => newUser()));
    await Promise.all(buyers.map((buyer) => give(buyer.id, 10)));
    const results = await Promise.allSettled(buyers.map((buyer) => buy(product.id, buyer.id)));
    expect(codes(results)).toEqual(['OK', ...Array(7).fill('OUT_OF_STOCK')]);
    const balances = await Promise.all(buyers.map((buyer) => coin(buyer.id)));
    expect(balances.reduce((sum, value) => sum + value, 0)).toBe(70);
  });

  it('treats a double click as one purchase', async () => {
    await give(userId, 100);
    const product = await newProduct({ price: 30, stock: 5 });
    const [first, second] = await Promise.all([buy(product.id, userId, 'click'), buy(product.id, userId, 'click')]);
    expect(first.id).toBe(second.id);
    expect(first.code).toMatch(/^[2-9A-HJ-NP-Z]{5}$/);
    expect(await coin(userId)).toBe(70);
  });

  it('refunds and restocks once', async () => {
    await give(userId, 40);
    const product = await newProduct({ price: 40, stock: 1 });
    const purchase = await buy(product.id);
    const results = await Promise.allSettled([1, 2, 3].map(() => cancelPurchase(db, purchase.id, userId)));
    expect(codes(results)).toEqual(['INVALID_STATE', 'INVALID_STATE', 'OK']);
    expect(await coin(userId)).toBe(40);
    expect(await stock(product.id)).toBe(1);
  });

  it('pre-orders without stock and does not invent stock on cancel', async () => {
    await give(userId, 40);
    const product = await newProduct({ price: 40, stock: 0, preorder: true });
    const purchase = await buy(product.id);
    expect(purchase.preorder).toBe(true);
    await cancelPurchase(db, purchase.id, userId);
    expect(await stock(product.id)).toBe(0);
  });

  it('enforces level and single ownership of hero items', async () => {
    await give(userId, 100);
    const locked = await newProduct({ kind: 'HERO_ITEM', price: 10, minLevel: 5 });
    await expect(buy(locked.id)).rejects.toMatchObject({ code: 'LEVEL_TOO_LOW' });
    const item = await newProduct({ kind: 'HERO_ITEM', price: 10 });
    expect(codes(await Promise.allSettled([buy(item.id), buy(item.id)]))).toEqual(['ALREADY_OWNED', 'OK']);
  });

  it('allows two streak shields per Tashkent month', async () => {
    await give(userId, 1_000);
    const shield = await db.product.create({ data: { sku: SHIELD_SKU, kind: 'DIGITAL', titleUz: 'S', titleRu: 'S', titleEn: 'S', art: 'shield', price: 1 } });
    const at = (iso: string) => buyProduct(db, { userId, productId: shield.id, requestKey: randomUUID(), now: new Date(iso) }, eco);
    const results = await Promise.allSettled(Array.from({ length: 5 }, () => at('2026-12-31T18:30:00Z')));
    expect(codes(results)).toEqual(['MONTHLY_LIMIT', 'MONTHLY_LIMIT', 'MONTHLY_LIMIT', 'OK', 'OK']);
    await at('2026-12-31T19:30:00Z');
    expect((await db.streakState.findUniqueOrThrow({ where: { userId } })).shields).toBe(3);
    expect(await coin(userId)).toBe(1_000 - 3 * eco.streak.shieldPrice);
  });
});

describe('nightly check', () => {
  it('runs once a day, reports a broken balance and removes dead sessions', async () => {
    const admin = await db.user.create({
      data: {
        login: 'night',
        loginKey: 'night',
        passwordHash: 'x',
        surname: 'Demo',
        name: 'Admin',
        nameKey: 'demo admin',
        publicName: 'Admin',
        role: 'SUPER_ADMIN',
      },
    });
    await give(userId, 10);
    await db.wallet.updateMany({ where: { userId }, data: { balance: 11 } });
    await db.session.create({ data: { userId, tokenHash: 'dead', userAgent: '', expiresAt: new Date(0) } });
    expect(await runJobs(db, eco, {}, new Date('2026-12-20T02:59:00+05:00'))).not.toContain('nightly');
    const at = new Date('2026-12-20T03:10:00+05:00');
    const runs = await Promise.all([runJobs(db, eco, {}, at), runJobs(db, eco, {}, at)]);
    expect(runs.flat().filter((name) => name === 'nightly')).toHaveLength(1);
    expect(await runJobs(db, eco, {}, at)).not.toContain('nightly');
    expect(await db.jobRun.findUnique({ where: { key: 'nightly:2026-12-20' } })).toMatchObject({ report: { mismatches: 1, sessions: 1, links: 0 } });
    expect(await db.notification.count({ where: { userId: admin.id, href: '/admin/audit' } })).toBe(1);
    await db.wallet.updateMany({ where: { userId }, data: { balance: 10 } });
  });
});
