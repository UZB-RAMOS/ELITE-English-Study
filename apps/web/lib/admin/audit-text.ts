import type messages from '@/messages/uz.json';

type Did = keyof (typeof messages)['admin']['did'];
/** What a row of the audit log says in plain words. A new action without a text is still shown, as “another action”. */
export const auditText = (t: ((key: `did.${Did}` | 'didOther') => string) & { has: (key: `did.${Did}`) => boolean }, action: string): string => {
  const key = `did.${action as Did}` as const;
  return t.has(key) ? t(key) : t('didOther');
};
