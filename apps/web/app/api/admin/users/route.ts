import { checkUsers, createUsers, Role } from '@voyage/db';
import { z } from 'zod';
import { access, notTheLogin } from '@/lib/admin/access';
import { api } from '@/lib/api';
import { db } from '@/lib/db';

const name = z.string().trim().min(1).max(60);
const user = z.object({
  ...access,
  surname: name,
  name,
  role: z.enum(Role),
  branchId: z.string().max(40).nullable(),
  groupId: z.string().max(40).nullable(),
  phone: z
    .string()
    .regex(/^\+998\d{9}$/)
    .nullable()
    .optional(),
  childLogin: access.login.nullable().optional(),
});
const body = z.object({
  users: z
    .array(user.refine(notTheLogin, { path: ['password'] }))
    .min(1)
    .max(200),
  dryRun: z.boolean(),
});
/** Nothing is written while a single line has a problem. */
export const POST = api({ body, roles: ['SUPER_ADMIN', 'BRANCH_ADMIN'], perMinute: 20 }, async ({ user: staff, body: { users, dryRun } }) => {
  const problems = await checkUsers(db(), staff, users);
  return { problems, accounts: dryRun || problems.some(Boolean) ? [] : await createUsers(db(), staff, users) };
});
