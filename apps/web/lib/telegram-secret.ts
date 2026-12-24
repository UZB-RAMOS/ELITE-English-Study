import { createHmac } from 'node:crypto';

/** Telegram repeats this value in a header of every update. Derived, so there is no extra secret to store. */
export const webhookSecret = (sessionSecret: string): string => createHmac('sha256', sessionSecret).update('telegram-webhook').digest('hex');
