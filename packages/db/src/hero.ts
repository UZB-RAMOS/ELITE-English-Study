import { DEFAULT_LOADOUT, HERO_ITEMS, isValidLoadout, type Loadout } from '@voyage/shared';
import type { Db, Tx } from './client';
import { DomainError } from './errors';
import { isPremium } from './payments';

const FREE = HERO_ITEMS.filter((item) => item.price === 0 && !item.premium).map((item) => item.sku);
const PREMIUM = HERO_ITEMS.filter((item) => item.premium).map((item) => item.sku);

export const getOwnedHeroSkus = async (db: Db | Tx, userId: string): Promise<Set<string>> => {
  const [premium, bought] = await Promise.all([
    isPremium(db, userId),
    db.purchase.findMany({
      where: { userId, state: { not: 'CANCELLED' }, product: { kind: 'HERO_ITEM' } },
      select: { product: { select: { sku: true } } },
    }),
  ]);
  return new Set([...FREE, ...(premium ? PREMIUM : []), ...bought.map((row) => row.product.sku)]);
};

/** Premium items stay saved but are not shown while the subscription is over. */
export const getLoadouts = async (db: Db | Tx, userIds: string[]): Promise<Map<string, Loadout>> => {
  const rows = await db.heroLoadout.findMany({
    where: { userId: { in: userIds } },
    select: { userId: true, characterSku: true, outfitSkus: true, backgroundSku: true, frameSku: true },
  });
  const wears = (row: (typeof rows)[number]) => [...row.outfitSkus, row.frameSku].some((sku) => PREMIUM.includes(sku));
  const dressed = rows.filter(wears).map((row) => row.userId);
  const paid = new Set(
    dressed.length
      ? (await db.subscription.findMany({ where: { userId: { in: dressed }, activeUntil: { gt: new Date() } }, select: { userId: true } })).map(
          (row) => row.userId,
        )
      : [],
  );
  const plain = (loadout: Loadout): Loadout => ({
    ...loadout,
    outfitSkus: loadout.outfitSkus.filter((sku) => !PREMIUM.includes(sku)),
    frameSku: PREMIUM.includes(loadout.frameSku) ? DEFAULT_LOADOUT.frameSku : loadout.frameSku,
  });
  const saved = new Map(rows.map(({ userId, ...loadout }) => [userId, paid.has(userId) ? loadout : plain(loadout)]));
  return new Map(userIds.map((id) => [id, saved.get(id) ?? DEFAULT_LOADOUT]));
};

export const saveLoadout = async (db: Db, userId: string, loadout: Loadout): Promise<void> => {
  if (!isValidLoadout(loadout)) throw new DomainError('INVALID_STATE');
  const owned = await getOwnedHeroSkus(db, userId);
  const worn = [loadout.characterSku, loadout.backgroundSku, loadout.frameSku, ...loadout.outfitSkus];
  if (!worn.every((sku) => owned.has(sku))) throw new DomainError('NOT_FOUND');
  await db.heroLoadout.upsert({ where: { userId }, create: { userId, ...loadout }, update: loadout });
};
