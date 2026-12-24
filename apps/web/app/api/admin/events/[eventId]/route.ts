import { markEventAttendance } from '@voyage/db';
import { z } from 'zod';
import { findClub, findEvent } from '@/lib/admin/events';
import { toCsv } from '@/lib/admin/store';
import { api, ApiError } from '@/lib/api';
import { db } from '@/lib/db';
import { STAFF } from '@/lib/session';

export const PUT = api(
  { body: z.object({ userId: z.string().max(40), attended: z.boolean() }), roles: STAFF, perMinute: 200 },
  async ({ user, params, body }) => {
    await markEventAttendance(db(), user, params.eventId!, body.userId, body.attended);
    return null;
  },
);
export const GET = api({ roles: STAFF }, async ({ user, params, request }) => {
  const club = new URL(request.url).searchParams.get('kind') === 'club';
  const item = club ? await findClub(user, params.eventId!) : await findEvent(user, params.eventId!);
  if (!item) throw new ApiError('NOT_FOUND');
  const rows = item.registrations.map((row) => ({
    login: row.user.login,
    surname: row.user.surname,
    name: row.user.name,
    registeredAt: row.createdAt,
    attended: 'attended' in row ? row.attended : '',
  }));
  return new Response(toCsv(['login', 'surname', 'name', 'registeredAt', 'attended'], rows), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': 'attachment; filename="registrations.csv"',
      'Cache-Control': 'private, no-store',
    },
  });
});
