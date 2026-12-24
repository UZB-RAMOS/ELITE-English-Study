import { z } from 'zod';
import { api, ApiError } from '@/lib/api';
import { db } from '@/lib/db';
import { providerFor, receiveWebhook } from '@/lib/payments';
import { mockMessage } from '@/lib/payments/mock';

/** Plays the part of the provider's server: the result still goes through the signed webhook path. */
export const POST = api({ body: z.object({ state: z.enum(['PAID', 'CANCELLED']) }) }, async ({ user, params, body }) => {
  providerFor('mock');
  const payment = await db().payment.findFirst({ where: { id: params.paymentId!, userId: user.id, provider: 'mock', state: 'PENDING' } });
  if (!payment?.providerRef) throw new ApiError('INVALID_STATE');
  const { headers, body: raw } = mockMessage({
    eventKey: `${payment.id}:${body.state}`,
    providerRef: payment.providerRef,
    state: body.state,
    amountSom: payment.amountSom,
  });
  await receiveWebhook('mock', headers, raw);
  return null;
});
