import { cache } from 'react';
import { db } from './db';

/** Texts that the school edits in the staff panel. An empty one counts as missing, so nothing invented is shown. */
export const getBlock = cache(async (key: string) => {
  const row = await db().contentBlock.findUnique({ where: { key } });
  return row?.body ? { bodyUz: row.body, bodyRu: row.bodyRu, bodyEn: row.bodyEn } : null;
});
