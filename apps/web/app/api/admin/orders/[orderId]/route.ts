import { advanceOrder, audit, cancelPurchase } from '@voyage/db';
import { z } from 'zod';
import { api, ApiError } from '@/lib/api';
import { db } from '@/lib/db';

export const POST = api(
  { body: z.object({ to: z.enum(['READY', 'HANDED_OVER', 'CANCELLED']) }), roles: ['SUPER_ADMIN', 'BRANCH_ADMIN'] },
  async ({ user, params, body: { to } }) => {
    const id = params.orderId!;
    if (to !== 'CANCELLED') {
      await advanceOrder(db(), user, id, to);
      return null;
    }
    const order = await db().purchase.findFirst({
      where: { id, product: { kind: 'PHYSICAL' }, ...(user.role === 'BRANCH_ADMIN' && { user: { branchId: user.branchId } }) },
      select: { id: true },
    });
    if (!order) throw new ApiError('NOT_FOUND');
    await cancelPurchase(db(), id, user.id);
    await audit(db(), { actorId: user.id, action: 'CANCELLED', targetType: 'Purchase', targetId: id });
    return null;
  },
);
