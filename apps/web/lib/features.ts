import { getFlags } from '@voyage/db';
import type { Flag, Flags } from '@voyage/shared';
import { redirect } from 'next/navigation';
import { ApiError } from './api';
import { db } from './db';
import { perProcess } from './per-process';

const TTL = 15_000;
const memory = perProcess('features', () => ({ cached: undefined as { value: Flags; until: number } | undefined }));

/** Switches that a super admin turns in the staff panel. Other processes follow within fifteen seconds. */
export const features = async (): Promise<Flags> => {
  if (memory.cached && memory.cached.until > Date.now()) return memory.cached.value;
  const value = await getFlags(db());
  memory.cached = { value, until: Date.now() + TTL };
  return value;
};
export const forgetFeatures = (): void => {
  memory.cached = undefined;
};
/** For pages: a switched-off section sends the reader home instead of showing a broken page. */
export const requireFeature = async (flag: Flag): Promise<void> => {
  if (!(await features())[flag]) redirect('/');
};
/** For route handlers. */
export const assertFeature = async (flag: Flag): Promise<void> => {
  if (!(await features())[flag]) throw new ApiError('FEATURE_OFF');
};
