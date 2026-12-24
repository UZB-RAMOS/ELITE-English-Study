import { heroItem, type HeroPlace, type Loadout } from '@voyage/shared';

/** Garments with straps or a collar. That part lies over a coat, while the rest hangs behind it. */
const STRAPS = ['fit-backpack', 'fit-cape', 'fit-star-cape'];
/** `fit-star-cape` is `star-cape` in the folder of the pictures. */
const nameOf = (sku: string) => sku.slice(sku.indexOf('-') + 1);
const known = (sku: string, slot: string, fallback: string) => (heroItem(sku)?.slot === slot ? nameOf(sku) : fallback);

/** The pictures of a hero from back to front, without their ending: `.webp` is 600×720 and `-s.webp` 240×288. */
export const heroLayers = ({ characterSku, outfitSkus, backgroundSku }: Loadout): string[] => {
  const who = known(characterSku, 'CHARACTER', 'fox');
  const worn = (place: HeroPlace) => outfitSkus.filter((sku) => heroItem(sku)?.place === place);
  const straps = worn('back').filter((sku) => STRAPS.includes(sku));
  const garments = [
    ...[...worn('back'), ...worn('body')].map(nameOf),
    ...straps.map((sku) => `${nameOf(sku)}-front`),
    ...[...worn('face'), ...worn('head'), ...worn('hand')].map(nameOf),
  ];
  return [`/hero/bg/${known(backgroundSku, 'BACKGROUND', 'sunset')}`, ...['plain', ...garments].map((name) => `/hero/${who}/${name}`)];
};
