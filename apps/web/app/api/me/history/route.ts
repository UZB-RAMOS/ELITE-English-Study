import { Currency, getHistory } from '@voyage/db';
import { isMonth } from '@voyage/shared';
import { getLocale } from 'next-intl/server';
import { api, ApiError } from '@/lib/api';
import { db } from '@/lib/db';

/** Every student reads only their own ledger: the account comes from the session, never from the address. */
export const GET = api({}, async ({ user, request }) => {
  const query = new URL(request.url).searchParams;
  const currency = Object.values(Currency).find((item) => item === query.get('currency'));
  const month = query.get('month') ?? '';
  if (!currency || !isMonth(month)) throw new ApiError('BAD_REQUEST');
  return getHistory(db(), user.id, currency, month, await getLocale());
});
