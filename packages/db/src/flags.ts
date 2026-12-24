import { FLAGS, type Flag, type Flags } from '@voyage/shared';
import { assertSuper, type Staff } from './access';
import { audit } from './audit';
import type { Db } from './client';

export const getFlags = async (db: Db): Promise<Flags> => {
  const off = new Set((await db.featureFlag.findMany({ where: { enabled: false } })).map((row) => row.key));
  return Object.fromEntries(FLAGS.map((key) => [key, !off.has(key)])) as Flags;
};
export const setFlag = (db: Db, staff: Staff, key: Flag, enabled: boolean) =>
  db.$transaction(async (tx) => {
    assertSuper(staff);
    const before = await tx.featureFlag.findUnique({ where: { key } });
    await tx.featureFlag.upsert({ where: { key }, create: { key, enabled }, update: { enabled } });
    const was = { enabled: before?.enabled ?? true };
    await audit(tx, { actorId: staff.id, action: 'UPDATE', targetType: 'FeatureFlag', targetId: key, before: was, after: { enabled } });
  });
