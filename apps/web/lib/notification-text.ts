import { formatMoney, titleOf, type Locale, type Titles } from '@voyage/shared';
import type { NotificationText } from './message-keys';

export const NOTIFICATION_KINDS = [
  'LESSON',
  'HOMEWORK',
  'STREAK',
  'COIN',
  'TUITION',
  'SEASON',
  'EVENT',
  'CONTEST',
  'ORDER',
  'MODERATION',
  'BATTLE',
  'BROADCAST',
] as const;
export type NotificationKind = (typeof NOTIFICATION_KINDS)[number];

type Params = Record<string, string | number>;
/** The part of next-intl that both the browser hook and the server translator share. */
export type NotificationTranslator = (key: `text.${NotificationText}.${'title' | 'text'}`, params?: never) => string;

/** One text for the bell and for Telegram, always in the reader's language. A message without a key never shows the key. */
export const notificationText = (
  t: NotificationTranslator,
  { type, params }: { type: string; params: Params },
  locale: Locale,
): { title: string; body: string } => {
  // Staff wrote this one themselves, so it travels as it is.
  if (params.text !== undefined) return { title: String(params.title ?? ''), body: String(params.text) };
  const key = (params.state ? `${type}_${params.state}` : type) as NotificationText;
  const values = {
    ...params,
    ...(params.titleUz !== undefined && { title: titleOf(params as unknown as Titles, locale) }),
    ...(params.som !== undefined && { som: formatMoney(Number(params.som), locale) }),
  };
  return { title: t(`text.${key}.title`, values as never), body: t(`text.${key}.text`, values as never) };
};
