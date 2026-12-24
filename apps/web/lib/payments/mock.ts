import { createHmac, timingSafeEqual } from 'node:crypto';
import type { ProviderEvent } from '@voyage/db';
import { z } from 'zod';
import { env } from '../env';
import type { PaymentProvider } from './provider';

/** Local test provider. It moves no money; lib/env.ts refuses to start it on a public address. */
const SIGNATURE = 'x-mock-signature';
const message = z.object({
  eventKey: z.string().min(1).max(80),
  providerRef: z.string().min(1).max(80),
  state: z.enum(['PAID', 'CANCELLED', 'REFUNDED']),
  amountSom: z.number().int().positive(),
});
const sign = (body: string) => createHmac('sha256', `mock-payments:${env().SESSION_SECRET}`).update(body).digest('hex');

export const mockProvider: PaymentProvider = {
  key: 'mock',
  label: 'Demo',
  configured: () => env().PAYMENT_PROVIDER.includes('mock'),
  checkout: async (payment) => ({ url: `/payments/mock/${payment.id}`, providerRef: `mock_${payment.id}` }),
  verify: async (headers, body): Promise<ProviderEvent | null> => {
    const [given, real] = [Buffer.from(headers.get(SIGNATURE) ?? ''), Buffer.from(sign(body))];
    if (given.length !== real.length || !timingSafeEqual(given, real)) return null;
    const parsed = message.safeParse(JSON.parse(body));
    return parsed.success ? parsed.data : null;
  },
};
/** What the provider's own server would send after the student presses a button on its page. */
export const mockMessage = (event: z.infer<typeof message>): { headers: Headers; body: string } => {
  const body = JSON.stringify(event);
  return { body, headers: new Headers({ [SIGNATURE]: sign(body) }) };
};
