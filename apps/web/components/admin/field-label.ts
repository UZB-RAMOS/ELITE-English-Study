import type { useTranslations } from 'next-intl';
import type { AdminField } from '@/lib/message-keys';

/** `titleRu` is shown as "Nomi (ru)": one text for the three language columns. */
export const fieldLabel = (t: ReturnType<typeof useTranslations<'admin'>>, name: string): string => {
  const language = /^(title|body|description|explanation|meaning)(Uz|Ru|En)$/.exec(name);
  return language ? `${t(`field.${language[1] as 'title'}`)} (${language[2]!.toLowerCase()})` : t(`field.${name as AdminField}`);
};
