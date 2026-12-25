import { ACHIEVEMENTS, economyConfig, HERO_ITEMS, STYLE_ITEMS } from '@voyage/shared';
import { SHIELD_SKU, type Db } from '../../src';

export const seedCatalog = async (db: Db) => {
  await db.product.createMany({
    skipDuplicates: true,
    data: [
      ...HERO_ITEMS.filter((item) => item.price > 0).map(({ sku, slot, titleUz, titleRu, titleEn, price }) => ({
        sku,
        kind: 'HERO_ITEM' as const,
        slot,
        titleUz,
        titleRu,
        titleEn,
        art: sku,
        price,
      })),
      ...STYLE_ITEMS.map((item) => ({ ...item, kind: 'STYLE' as const, art: item.sku })),
      {
        sku: SHIELD_SKU,
        kind: 'DIGITAL',
        titleUz: 'Himoya qalqoni',
        titleRu: 'Щит',
        titleEn: 'Shield',
        descriptionUz: 'Bir kun kelolmasangiz ham, ketma-ket kunlar hisobi saqlanadi. Oyiga 2 tagacha olish mumkin.',
        descriptionRu: 'Если вы пропустите один день, счёт дней подряд сохранится. Можно купить не больше двух в месяц.',
        descriptionEn: 'Keeps your days in a row when you miss one day. You can buy up to two a month.',
        art: SHIELD_SKU,
        price: economyConfig.streak.shieldPrice,
      },
    ],
  });
  await db.achievement.createMany({ skipDuplicates: true, data: ACHIEVEMENTS.map((item, order) => ({ ...item, order })) });
};
