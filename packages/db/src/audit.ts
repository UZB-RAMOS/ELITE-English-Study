import type { Tx } from './client';
import type { Prisma } from './generated/prisma/client';

interface AuditInput {
  actorId: string;
  action: string;
  targetType: string;
  targetId: string;
  before?: unknown;
  after?: unknown;
}
/** Every staff change leaves a row here, written in the same transaction as the change itself. */
export const audit = (tx: Tx, { before, after, ...entry }: AuditInput) =>
  tx.auditLog.create({ data: { ...entry, before: before as Prisma.InputJsonValue, after: after as Prisma.InputJsonValue } });
