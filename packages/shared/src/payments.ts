export const PAYMENT_STATES = ['PENDING', 'PAID', 'CANCELLED', 'REFUNDED'] as const;
export type PaymentState = (typeof PAYMENT_STATES)[number];

const NEXT: Record<PaymentState, readonly PaymentState[]> = {
  PENDING: ['PAID', 'CANCELLED'],
  PAID: ['REFUNDED'],
  CANCELLED: [],
  REFUNDED: [],
};
/** `same` means a repeated webhook: acknowledge it and change nothing. */
export const paymentTransition = (from: PaymentState, to: PaymentState): 'apply' | 'same' | 'reject' =>
  from === to ? 'same' : NEXT[from].includes(to) ? 'apply' : 'reject';
