import type { Role } from '@voyage/db';
import type { SessionUser } from '@/lib/session';

const LOWER = ['STUDENT', 'PARENT', 'TEACHER'] as const satisfies Role[];
/** People this staff member may manage. */
export const peopleScope = (user: SessionUser) => (user.role === 'SUPER_ADMIN' ? {} : { branchId: user.branchId ?? '-', role: { in: [...LOWER] } });
export const rolesFor = (user: SessionUser): readonly Role[] => (user.role === 'SUPER_ADMIN' ? [...LOWER, 'BRANCH_ADMIN', 'SUPER_ADMIN'] : LOWER);
/** Teachers correct attendance for a week; later changes go through an administrator. */
export const ATTENDANCE_EDIT_DAYS = 7;
export const attendanceLocked = (user: SessionUser, startsAt: Date, now = Date.now()) =>
  user.role === 'TEACHER' && (startsAt.getTime() > now || now - startsAt.getTime() > ATTENDANCE_EDIT_DAYS * 86_400_000);
