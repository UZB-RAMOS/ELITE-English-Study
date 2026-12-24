import { cancelPayment } from '@voyage/db';
import { api, ApiError } from '@/lib/api';
import { db } from '@/lib/db';

export const GET = api({}, async ({ user, params }) => {
  const payment = await db().payment.findFirst({ where: { id: params.paymentId!, userId: user.id }, select: { state: true, amountSom: true } });
  if (!payment) throw new ApiError('NOT_FOUND');
  return payment;
});
export const DELETE = api({ roles: ['STUDENT'] }, async ({ user, params }) => {
  await cancelPayment(db(), user.id, params.paymentId!);
  return null;
});
