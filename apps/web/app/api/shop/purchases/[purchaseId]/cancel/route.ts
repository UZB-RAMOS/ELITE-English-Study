import { cancelPurchase } from '@voyage/db';
import { api, ApiError } from '@/lib/api';
import { db } from '@/lib/db';

/** Students cancel their own order until staff prepare it; after that the branch decides. */
export const POST = api({ roles: ['STUDENT'] }, async ({ user, params }) => {
  const own = await db().purchase.count({ where: { id: params.purchaseId!, userId: user.id } });
  if (!own) throw new ApiError('NOT_FOUND');
  await cancelPurchase(db(), params.purchaseId!, user.id, ['ACCEPTED']);
});
