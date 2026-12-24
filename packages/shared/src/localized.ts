import type { Locale } from './format';
import { canonicalUz, shortName } from './uz';

/** Content has one column per language. These helpers are the only place that chooses between them. */
export type Titles = { titleUz: string; titleRu: string; titleEn: string };
export const TITLES = { titleUz: true, titleRu: true, titleEn: true } as const;
export const DESCRIPTIONS = { descriptionUz: true, descriptionRu: true, descriptionEn: true } as const;
export const BODIES = { bodyUz: true, bodyRu: true, bodyEn: true } as const;
const SUFFIX = { uz: 'Uz', ru: 'Ru', en: 'En' } as const;

/** An empty translation falls back to the Uzbek text. */
export const pick = <Field extends string>(row: Record<`${Field}${'Uz' | 'Ru' | 'En'}`, string>, field: Field, locale: Locale): string =>
  row[`${field}${SUFFIX[locale]}`] || row[`${field}Uz`];
export const titleOf = (row: Titles, locale: Locale): string => pick(row, 'title', locale);

export type NameMode = 'INITIAL' | 'INITIALS' | 'NICKNAME';
/** What other students see. Full surnames are never shown to them. */
export const publicNameOf = (user: { name: string; surname: string; nameMode: NameMode; nickname: string | null }): string => {
  if (user.nameMode === 'NICKNAME' && user.nickname) return user.nickname;
  const short = shortName(user.name, user.surname);
  return canonicalUz(user.nameMode === 'INITIALS' ? `${short[0]!.toUpperCase()}. ${short.split(' ').at(-1)}` : short);
};
