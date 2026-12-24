import { applyProviderEvent, setProviderRef, type PaymentRow, type WebhookOutcome } from '@voyage/db';
import { economyConfig } from '@voyage/shared';
import { ApiError } from '../api';
import { db } from '../db';
import { mockProvider } from './mock';
import type { PaymentProvider } from './provider';

/**
 * Payme, Click and Uzum are named here so that the panel can show their state, but they stay off: their protocols need
 * a merchant contract and its documentation. docs/PAYMENTS.md explains how to add one.
 */
const notConnected = (key: string, label: string): PaymentProvider => {
  const refuse = () => Promise.reject(new ApiError('NOT_CONFIGURED'));
  return { key, label, configured: () => false, checkout: refuse, verify: refuse };
};
export const PROVIDERS: PaymentProvider[] = [mockProvider, notConnected('payme', 'Payme'), notConnected('click', 'Click'), notConnected('uzum', 'Uzum')];
export const activeProviders = (): PaymentProvider[] => PROVIDERS.filter((provider) => provider.configured());
export const providerFor = (key: string): PaymentProvider => {
  const provider = activeProviders().find((item) => item.key === key);
  if (!provider) throw new ApiError('NOT_CONFIGURED');
  return provider;
};

export const openCheckout = async (payment: PaymentRow): Promise<string> => {
  const { url, providerRef } = await providerFor(payment.provider).checkout(payment);
  await setProviderRef(db(), payment.id, providerRef);
  return url;
};
/** Null means that the message is not from the provider. */
export const receiveWebhook = async (key: string, headers: Headers, body: string): Promise<WebhookOutcome | null> => {
  const event = await providerFor(key).verify(headers, body);
  return event && applyProviderEvent(db(), key, event, body, economyConfig);
};
