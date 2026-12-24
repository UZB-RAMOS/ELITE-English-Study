import { cookies, headers } from 'next/headers';
import { asLocale, LOCALE_COOKIE, LOCALE_HEADER } from './locales';
import { MODES, THEMES, type Mode, type Theme } from './looks';

export { LOCALE_COOKIE, LOCALES } from './locales';
export { MODES, THEMES, type Mode, type Theme } from './looks';
export const THEME_COOKIE = 'theme';
export const MODE_COOKIE = 'mode';
export const MOTION_COOKIE = 'motion';

const YEAR = 31_536_000;
/** Read before the first paint, so the page never flashes another theme. The account keeps the main copy. */
export const preferenceCookie = { maxAge: YEAR, path: '/', sameSite: 'lax', secure: process.env.APP_URL?.startsWith('https://') } as const;

export const readTheme = async (): Promise<Theme> => {
  const value = (await cookies()).get(THEME_COOKIE)?.value;
  return THEMES.find((theme) => theme === value) ?? 'ELITE';
};
export const readMode = async (): Promise<Mode> => {
  const value = (await cookies()).get(MODE_COOKIE)?.value;
  return MODES.find((mode) => mode === value) ?? 'SYSTEM';
};
export const readLocale = async () => asLocale((await headers()).get(LOCALE_HEADER)) ?? asLocale((await cookies()).get(LOCALE_COOKIE)?.value) ?? 'uz';
export const readReducedMotion = async (): Promise<boolean> => (await cookies()).get(MOTION_COOKIE)?.value === 'reduce';
