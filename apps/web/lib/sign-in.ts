import { cookies } from 'next/headers';
import { LOCALE_COOKIE, MODE_COOKIE, MOTION_COOKIE, preferenceCookie, THEME_COOKIE, type Mode, type Theme } from './preferences';
import { startSession } from './session';

interface Account {
  id: string;
  theme: Theme;
  mode: Mode;
  locale: string;
  reduceMotion: boolean;
}
/** Opens a session and copies the saved settings into cookies, so the first page already looks right. */
export const signInAs = async (user: Account, request: Request): Promise<void> => {
  await startSession(user.id, request.headers.get('user-agent') ?? '');
  const jar = await cookies();
  jar.set(THEME_COOKIE, user.theme, preferenceCookie);
  jar.set(MODE_COOKIE, user.mode, preferenceCookie);
  jar.set(LOCALE_COOKIE, user.locale, preferenceCookie);
  jar.set(MOTION_COOKIE, user.reduceMotion ? 'reduce' : 'full', preferenceCookie);
};
