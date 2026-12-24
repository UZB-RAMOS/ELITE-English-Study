import { erasePerson, exportPerson, Role, updateUser } from '@voyage/db';
import { z } from 'zod';
import { api } from '@/lib/api';
import { db } from '@/lib/db';
import { currentUser } from '@/lib/session';
import { storage } from '@/lib/storage';

const name = z.string().trim().min(1).max(60);
const body = z.object({
  surname: name,
  name,
  phone: z
    .string()
    .regex(/^\+998\d{9}$/)
    .nullable(),
  role: z.enum(Role),
  branchId: z.string().max(40).nullable(),
  active: z.boolean(),
  groupIds: z.array(z.string().max(40)).max(20).default([]),
});
export const PUT = api({ body, roles: ['SUPER_ADMIN', 'BRANCH_ADMIN'] }, async ({ user, params, body: changes }) => {
  await updateUser(db(), user, params.userId!, changes);
  return null;
});
export const DELETE = api({ roles: ['SUPER_ADMIN'] }, async ({ user, params }) => {
  const files = await erasePerson(db(), user, params.userId!);
  await Promise.all(files.map((key) => storage().remove(key)));
  return null;
});

export const GET = async (_request: Request, { params }: { params: Promise<{ userId: string }> }) => {
  const [user, { userId }] = await Promise.all([currentUser(), params]);
  if (user?.role !== 'SUPER_ADMIN') return new Response(null, { status: 404 });
  const person = await exportPerson(db(), user, userId).catch(() => null);
  if (!person) return new Response(null, { status: 404 });
  return new Response(JSON.stringify(person, null, 2), {
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Content-Disposition': `attachment; filename="${userId}.json"`, 'Cache-Control': 'no-store' },
  });
};
