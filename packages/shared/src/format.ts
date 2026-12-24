export type Locale = 'uz' | 'ru' | 'en';
export const TIME_ZONE = 'Asia/Tashkent';
const NBSP = '\u00A0';

export const formatNumber = (value: number): string => {
  const [whole = '0', fraction] = Math.abs(value).toString().split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, NBSP);
  return `${value < 0 ? '\u2212' : ''}${grouped}${fraction ? `,${fraction}` : ''}`;
};
const SOM: Record<Locale, string> = { uz: 'so\u02BBm', ru: 'сум', en: 'UZS' };
export const formatMoney = (som: number, locale: Locale = 'uz'): string => `${formatNumber(som)}${NBSP}${SOM[locale]}`;

export const UZ_MONTHS = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'] as const;
export const UZ_WEEKDAYS = ['dushanba', 'seshanba', 'chorshanba', 'payshanba', 'juma', 'shanba', 'yakshanba'] as const;
export const UZ_WEEKDAYS_SHORT = ['Dush', 'Sesh', 'Chor', 'Pay', 'Jum', 'Shan', 'Yak'] as const;

const partsFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});
const parts = (date: Date) => {
  const map = Object.fromEntries(partsFormat.formatToParts(date).map((p) => [p.type, p.value]));
  return { y: map.year!, m: map.month!, d: map.day!, time: `${map.hour}:${map.minute}` };
};

/** Calendar day in Tashkent, e.g. "2026-12-19". All daily rules use it. */
export const dayKey = (date: Date): string => {
  const p = parts(date);
  return `${p.y}-${p.m}-${p.d}`;
};
export const dayNumber = (key: string): number => Math.round(Date.parse(`${key}T00:00:00Z`) / 86_400_000);
export const msUntilMidnight = (now: Date): number => Date.parse(`${dayKey(now)}T00:00:00+05:00`) + 86_400_000 - now.getTime();
/** 0 = Monday … 6 = Sunday. */
export const weekdayIndex = (date: Date): number => (dayNumber(dayKey(date)) + 3) % 7;

export const formatShortDate = (date: Date): string => {
  const p = parts(date);
  return `${p.d}.${p.m}.${p.y}`;
};
export const formatTime = (date: Date): string => parts(date).time;
export const formatLongDate = (date: Date, locale: Locale = 'uz'): string => {
  if (locale !== 'uz') {
    return new Intl.DateTimeFormat(locale === 'ru' ? 'ru-RU' : 'en-GB', { timeZone: TIME_ZONE, day: 'numeric', month: 'long', weekday: 'long' }).format(date);
  }
  const p = parts(date);
  return `${Number(p.d)}-${UZ_MONTHS[Number(p.m) - 1]}, ${UZ_WEEKDAYS[weekdayIndex(date)]}`;
};
/** "2026-12" -> "dekabr 2026". */
export const formatMonth = (month: string, locale: Locale = 'uz'): string => {
  const [year, number] = month.split('-').map(Number) as [number, number];
  if (locale === 'uz') return `${UZ_MONTHS[number - 1]} ${year}`;
  return new Intl.DateTimeFormat(locale === 'ru' ? 'ru-RU' : 'en-GB', { timeZone: 'UTC', month: 'long', year: 'numeric' }).format(
    new Date(Date.UTC(year, number - 1, 1)),
  );
};

export const isMonth = (value: string): boolean => /^20\d\d-(0[1-9]|1[0-2])$/.test(value);
export const shiftMonth = (month: string, by: number): string =>
  new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5)) - 1 + by, 1)).toISOString().slice(0, 7);
/** Midnight in Tashkent, when daily limits start again. */
export const dayStart = (now: Date): Date => new Date(`${dayKey(now)}T00:00:00+05:00`);
