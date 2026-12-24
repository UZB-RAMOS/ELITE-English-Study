/** U+02BB for oʻ/gʻ and U+02BC for the glottal stop are canonical (D4). */
const MARKS = /['\u2018\u2019\u02BB\u02BC`\u00B4]/g;

/** Folds every apostrophe variant to one character so texts can be compared. */
export const normalizeUz = (text: string): string => text.normalize('NFC').replace(MARKS, "'");

/** Comparison key for search, login and deduplication. */
export const searchKey = (text: string): string => normalizeUz(text).toLowerCase().replace(/\s+/g, ' ').trim();

/** Rewrites any apostrophe variant to the canonical display form. */
export const canonicalUz = (text: string): string =>
  normalizeUz(text)
    .replace(/([oOgG])'/g, '$1\u02BB')
    .replace(/(\p{L})'/gu, '$1\u02BC');

/** "Karimov", "Aziz" -> "Karimov A." (minors: public lists never show full names). */
export const shortName = (surname: string, name: string): string => {
  const initial = /^(?:[OoGg]['\u2018\u2019\u02BB\u02BC`\u00B4]|[Ss][Hh]|[Cc][Hh]|.)/u.exec(name.trim())?.[0];
  return initial ? `${surname.trim()} ${initial[0]!.toUpperCase()}${initial.slice(1)}.` : surname.trim();
};
