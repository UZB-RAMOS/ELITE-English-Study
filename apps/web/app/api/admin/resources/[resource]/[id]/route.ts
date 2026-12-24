import { z } from 'zod';
import { deleteRow, resourceFor, saveRow } from '@/lib/admin/store';
import { api } from '@/lib/api';

export const PUT = api({ body: z.object({ row: z.record(z.string(), z.unknown()) }) }, async ({ user, params, body }) => ({
  id: await saveRow(resourceFor(params.resource!, user), user, params.id!, body.row),
}));
export const DELETE = api({}, async ({ user, params }) => {
  await deleteRow(resourceFor(params.resource!, user), user, params.id!);
  return null;
});
