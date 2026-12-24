import { adjustBalance, Currency } from '@voyage/db';
import { economyConfig } from '@voyage/shared';
import { z } from 'zod';
import { api } from '@/lib/api';
import { db } from '@/lib/db';

const body = z.object({
  login: z.string().trim().min(1).max(40),
  currency: z.enum(Currency),
  amount: z
    .number()
    .int()
    .min(-100_000)
    .max(100_000)
    .refine((value) => value !== 0),
  note: z.string().trim().min(3).max(200),
  requestKey: z.uuid(),
});
export const POST = api({ body, roles: ['SUPER_ADMIN'] }, async ({ user, body: input }) => {
  await adjustBalance(db(), user, input, economyConfig);
  return null;
});
