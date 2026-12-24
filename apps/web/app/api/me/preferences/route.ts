import { getThemes, NotificationType } from '@voyage/db';
import { cookies } from 'next/headers';
import { z } from 'zod';
import { api, ApiError } from '@/lib/api';
import { db } from '@/lib/db';
import { LOCALE_COOKIE, LOCALES, MODE_COOKIE, MODES, MOTION_COOKIE, preferenceCookie, THEME_COOKIE, THEMES } from '@/lib/preferences';

const body = z
  .object({
    theme: z.enum(THEMES),
    mode: z.enum(MODES),
    locale: z.enum(LOCALES),
    reduceMotion: z.boolean(),
    mascot: z.boolean(),
    mutedTypes: z.array(z.enum(NotificationType)).max(20),
  })
  .partial()
  .refine((value) => Object.keys(value).length > 0);

export const PATCH = api({ body }, async ({ user, body: changes }) => {
  const { theme, mode, locale, reduceMotion } = changes;
  if (theme && !(await getThemes(db(), user.id)).includes(theme)) throw new ApiError('FORBIDDEN');
  await db().user.update({ where: { id: user.id }, data: changes });
  const jar = await cookies();
  if (theme) jar.set(THEME_COOKIE, theme, preferenceCookie);
  if (mode) jar.set(MODE_COOKIE, mode, preferenceCookie);
  if (locale) jar.set(LOCALE_COOKIE, locale, preferenceCookie);
  if (reduceMotion !== undefined) jar.set(MOTION_COOKIE, reduceMotion ? 'reduce' : 'full', preferenceCookie);
});
