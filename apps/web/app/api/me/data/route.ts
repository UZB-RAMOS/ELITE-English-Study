import { exportPerson, requestData } from '@voyage/db';
import { api } from '@/lib/api';
import { db } from '@/lib/db';

/** Everything the platform stores about the reader, as a file. The account comes from the session only. */
export const GET = api({}, async ({ user }) => {
  const data = await exportPerson(db(), user, user.id);
  return new Response(JSON.stringify(data, null, 2), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': 'attachment; filename="my-data.json"',
      'Cache-Control': 'private, no-store',
    },
  });
});
/** A request to be deleted. An administrator handles it together with the parents. */
export const DELETE = api({ roles: ['STUDENT'], perMinute: 3 }, ({ user }) => requestData(db(), user.id, 'DELETE'));
