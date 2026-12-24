import { BRAND } from '@voyage/shared';

/** A Telegram chat with the school. `draft` only fills the message box: nothing is sent until the visitor presses the button there. */
export const contactUrl = (draft?: string): string => `https://t.me/${BRAND.telegram}${draft ? `?text=${encodeURIComponent(draft)}` : ''}`;
