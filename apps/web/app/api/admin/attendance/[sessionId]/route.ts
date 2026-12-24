import { AttendanceState, markAttendance } from '@voyage/db';
import { economyConfig } from '@voyage/shared';
import { z } from 'zod';
import { attendanceLocked } from '@/lib/admin/scope';
import { api, ApiError } from '@/lib/api';
import { db } from '@/lib/db';
import { STAFF } from '@/lib/session';

const body = z.object({ userId: z.string().min(1).max(40), state: z.enum(AttendanceState), coin: z.number().int().min(0).max(100).optional() });
export const POST = api({ body, roles: STAFF, perMinute: 300 }, async ({ user, params, body: mark }) => {
  const sessionId = params.sessionId!;
  const session = await db().lessonSession.findUnique({ where: { id: sessionId }, select: { startsAt: true } });
  if (!session) throw new ApiError('NOT_FOUND');
  if (attendanceLocked(user, session.startsAt)) throw new ApiError('INVALID_STATE');
  await markAttendance(db(), user, { sessionId, ...mark }, economyConfig);
  return db().attendance.findUniqueOrThrow({ where: { sessionId_userId: { sessionId, userId: mark.userId } }, select: { coin: true } });
});
