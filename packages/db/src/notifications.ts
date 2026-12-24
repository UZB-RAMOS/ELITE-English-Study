import type { Db, Tx } from './client';
import type { NotificationType } from './generated/prisma/enums';

export interface Notice {
  userId: string;
  type: NotificationType;
  params?: Record<string, string | number>;
  href?: string;
  key?: string;
}
/** Texts are rendered from `params` in the reader's language. A repeated key is ignored, muted types are skipped. */
export const notify = async (tx: Db | Tx, notice: Notice): Promise<void> => {
  if (await tx.user.count({ where: { id: notice.userId, mutedTypes: { has: notice.type } } })) return;
  await tx.notification.createMany({ data: [notice], skipDuplicates: true });
};
