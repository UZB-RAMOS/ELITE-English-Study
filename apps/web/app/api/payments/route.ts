import { createPayment, MAX_PAYMENT, MIN_PAYMENT } from '@voyage/db';
import { economyConfig } from '@voyage/shared';
import { z } from 'zod';
import { api } from '@/lib/api';
import { db } from '@/lib/db';
import { assertFeature } from '@/lib/features';
import { openCheckout, providerFor } from '@/lib/payments';

const base = { provider: z.string().max(20), requestKey: z.uuid() };
const body = z.discriminatedUnion('type', [
  z.object({ type: z.literal('TUITION'), amountSom: z.number().int().min(MIN_PAYMENT).max(MAX_PAYMENT), ...base }),
  // The price of a plan comes from the server catalogue, so the browser sends only its key.
  z.object({ type: z.literal('PREMIUM'), plan: z.string().max(20), ...base }),
]);
export const POST = api({ body, roles: ['STUDENT'], perMinute: 10 }, async ({ user, body: input }) => {
  await assertFeature('payments');
  providerFor(input.provider);
  return { url: await openCheckout(await createPayment(db(), { ...input, userId: user.id }, economyConfig)) };
});
