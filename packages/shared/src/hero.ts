import type { Titles } from './localized';

export type HeroSlot = 'CHARACTER' | 'OUTFIT' | 'FRAME' | 'BACKGROUND';
/** A student wears at most one outfit item per place. */
export type HeroPlace = 'head' | 'face' | 'body' | 'back' | 'hand';
export interface HeroItem extends Titles {
  sku: string;
  slot: HeroSlot;
  place?: HeroPlace;
  price: number;
  minLevel?: number;
  premium?: boolean;
}
type Names = [uz: string, ru: string, en: string];
const item =
  (slot: HeroSlot, prefix: string) =>
  (key: string, [titleUz, titleRu, titleEn]: Names, price: number, minLevel?: number): HeroItem => ({
    sku: `${prefix}-${key}`,
    slot,
    titleUz,
    titleRu,
    titleEn,
    price,
    minLevel,
  });
const character = item('CHARACTER', 'char');
const frame = item('FRAME', 'frame');
const background = item('BACKGROUND', 'bg');
const outfit = (place: HeroPlace, key: string, names: Names, price: number, minLevel?: number): HeroItem => ({
  ...item('OUTFIT', 'fit')(key, names, price, minLevel),
  place,
});

/** Original drawings live in the web app; prices here are only the seed values, the shop table is authoritative. */
export const HERO_ITEMS: HeroItem[] = [
  character('fox', ['Bilimdon tulki', 'Умный лис', 'Clever fox'], 0),
  character('explorer', ['Izquvar', 'Исследователь', 'Explorer'], 0),
  character('guide', ['Yosh ustoz', 'Юный учитель', 'Young teacher'], 0),
  character('robot', ['Robot lugʻat', 'Робот-словарь', 'Dictionary robot'], 29),
  character('owl', ['Dono boyoʻgʻli', 'Мудрая сова', 'Wise owl'], 39, 2),
  character('cat', ['Yulduzli mushuk', 'Звёздный кот', 'Starry cat'], 79, 4),
  outfit('head', 'cap', ['Kepka', 'Кепка', 'Cap'], 19),
  outfit('head', 'beanie', ['Qishki shapka', 'Зимняя шапка', 'Beanie'], 19),
  outfit('head', 'doppi', ['Doʻppi', 'Тюбетейка', 'Doppi'], 29),
  outfit('head', 'headphones', ['Quloqchin', 'Наушники', 'Headphones'], 29),
  outfit('head', 'partyhat', ['Bayram qalpogʻi', 'Праздничный колпак', 'Party hat'], 19),
  outfit('head', 'sunhat', ['Yozgi shlyapa', 'Летняя шляпа', 'Sun hat'], 39, 2),
  outfit('head', 'crown', ['Toj', 'Корона', 'Crown'], 99, 5),
  outfit('face', 'glasses', ['Koʻzoynak', 'Очки', 'Glasses'], 19),
  outfit('face', 'sunglasses', ['Quyosh koʻzoynagi', 'Солнечные очки', 'Sunglasses'], 39),
  outfit('body', 'hoodie', ['Hudi', 'Худи', 'Hoodie'], 29),
  outfit('body', 'jacket', ['Teri kurtka', 'Кожаная куртка', 'Leather jacket'], 39),
  outfit('body', 'raincoat', ['Yomgʻirpoʻsh', 'Дождевик', 'Raincoat'], 59, 3),
  outfit('body', 'scarf', ['Sharf', 'Шарф', 'Scarf'], 19),
  outfit('body', 'medal', ['Aʼlochi medali', 'Медаль отличника', 'Top student medal'], 49),
  outfit('back', 'backpack', ['Ryukzak', 'Рюкзак', 'Backpack'], 29),
  outfit('back', 'cape', ['Plash', 'Плащ', 'Cape'], 39),
  outfit('back', 'balloons', ['Havo sharlari', 'Воздушные шары', 'Balloons'], 69, 4),
  outfit('hand', 'book', ['Lugʻat kitobi', 'Словарь', 'Dictionary'], 39),
  outfit('hand', 'flag', ['Bayroqcha', 'Флажок', 'Little flag'], 19),
  { ...outfit('back', 'star-cape', ['Yulduzli plash', 'Звёздный плащ', 'Star cape'], 0), premium: true },
  frame('plain', ['Oddiy ramka', 'Простая рамка', 'Plain frame'], 0),
  frame('ruler', ['Chizgʻich', 'Линейка', 'Ruler'], 39),
  frame('pencil', ['Qalam chizigʻi', 'Линия карандаша', 'Pencil line'], 49),
  frame('gold', ['Oltin ramka', 'Золотая рамка', 'Gold frame'], 99, 5),
  { ...frame('laurel', ['Premium ramka', 'Премиум-рамка', 'Premium frame'], 0), premium: true },
  background('sunset', ['Oltin shom', 'Золотой закат', 'Golden sunset'], 0),
  background('classroom', ['Sinfxona', 'Класс', 'Classroom'], 19),
  background('beach', ['Sohil', 'Пляж', 'Beach'], 19),
  background('mountains', ['Togʻlar', 'Горы', 'Mountains'], 29),
  background('library', ['Kutubxona', 'Библиотека', 'Library'], 29),
  background('market', ['Bozor', 'Базар', 'Market'], 39),
  background('city', ['Tungi shahar', 'Ночной город', 'Night city'], 149, 6),
];
const bySku = new Map(HERO_ITEMS.map((row) => [row.sku, row]));
export const heroItem = (sku: string): HeroItem | undefined => bySku.get(sku);

export interface Loadout {
  characterSku: string;
  outfitSkus: string[];
  backgroundSku: string;
  frameSku: string;
}
export const DEFAULT_LOADOUT: Loadout = { characterSku: 'char-fox', outfitSkus: [], backgroundSku: 'bg-sunset', frameSku: 'frame-plain' };

/** Puts an item on: replaces whatever occupied the same slot or place. An outfit that is already on comes off. */
export const equip = (loadout: Loadout, sku: string): Loadout => {
  const chosen = heroItem(sku);
  if (!chosen) return loadout;
  if (chosen.slot === 'CHARACTER') return { ...loadout, characterSku: sku };
  if (chosen.slot === 'BACKGROUND') return { ...loadout, backgroundSku: sku };
  if (chosen.slot === 'FRAME') return { ...loadout, frameSku: sku };
  const others = loadout.outfitSkus.filter((worn) => heroItem(worn)?.place !== chosen.place);
  return { ...loadout, outfitSkus: loadout.outfitSkus.includes(sku) ? others : [...others, sku] };
};
export const isValidLoadout = (loadout: Loadout): boolean => {
  const places = loadout.outfitSkus.map((sku) => heroItem(sku)?.place);
  return (
    heroItem(loadout.characterSku)?.slot === 'CHARACTER' &&
    heroItem(loadout.backgroundSku)?.slot === 'BACKGROUND' &&
    heroItem(loadout.frameSku)?.slot === 'FRAME' &&
    places.every(Boolean) &&
    new Set(places).size === places.length
  );
};

/** Style section of the shop: themes open a look of the whole site, stickers decorate the student card. */
export const STYLE_ITEMS: (Titles & { sku: string; price: number })[] = [
  { sku: 'theme-pixel', titleUz: 'PIXEL mavzusi', titleRu: 'Тема PIXEL', titleEn: 'PIXEL theme', price: 60 },
  { sku: 'theme-neon', titleUz: 'NEON mavzusi', titleRu: 'Тема NEON', titleEn: 'NEON theme', price: 90 },
  { sku: 'sticker-pencil', titleUz: '«Qalam» stikeri', titleRu: 'Стикер «Карандаш»', titleEn: 'Pencil sticker', price: 25 },
  { sku: 'sticker-book', titleUz: '«Kitob» stikeri', titleRu: 'Стикер «Книга»', titleEn: 'Book sticker', price: 25 },
  { sku: 'sticker-lamp', titleUz: '«Chiroq» stikeri', titleRu: 'Стикер «Лампочка»', titleEn: 'Light bulb sticker', price: 25 },
  { sku: 'sticker-cap', titleUz: '«Bitiruvchi» stikeri', titleRu: 'Стикер «Выпускник»', titleEn: 'Graduate sticker', price: 35 },
];
/** ELITE and ESKI are free for everyone. */
export const THEME_SKUS = { PIXEL: 'theme-pixel', NEON: 'theme-neon' } as const;
