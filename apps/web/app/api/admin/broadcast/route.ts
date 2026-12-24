import { broadcast } from '@voyage/db';
import { z } from 'zod';
import { api } from '@/lib/api';
import { db } from '@/lib/db';

const id = z.string().max(40).nullable();
const body = z.object({
  type: z.enum(['BROADCAST', 'TUITION', 'EVENT']),
  branchId: id,
  groupId: id,
  title: z.string().trim().min(1).max(80),
  text: z.string().trim().min(1).max(500),
  href: z
    .string()
    .regex(/^\/(?!\/)[\w/?=&-]*$/)
    .max(120)
    .nullable(),
});
export const POST = api({ body, roles: ['SUPER_ADMIN', 'BRANCH_ADMIN'], perMinute: 5 }, async ({ user, body: input }) => ({
  count: await broadcast(db(), user, input),
}));
