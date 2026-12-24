import type { PaymentRow, ProviderEvent } from '@voyage/db';

/** One payment company. The site never sees card data: the checkout page belongs to the provider. */
export interface PaymentProvider {
  key: string;
  label: string;
  configured: () => boolean;
  /** Opens a checkout and returns where to send the student. */
  checkout: (payment: PaymentRow) => Promise<{ url: string; providerRef: string }>;
  /** Returns null when the signature is wrong. It must never trust an unsigned field. */
  verify: (headers: Headers, body: string) => Promise<ProviderEvent | null>;
}
