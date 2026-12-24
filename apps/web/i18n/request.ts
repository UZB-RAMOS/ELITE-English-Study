import { TIME_ZONE } from '@voyage/shared';
import { getRequestConfig } from 'next-intl/server';
import { readLocale } from '@/lib/preferences';

export default getRequestConfig(async () => {
  const locale = await readLocale();
  return { locale, timeZone: TIME_ZONE, messages: (await import(`../messages/${locale}.json`)).default };
});
