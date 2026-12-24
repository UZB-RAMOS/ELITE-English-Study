import type { Db, Tx } from './client';
import { DomainError } from './errors';
import type { Role } from './generated/prisma/enums';

export interface Staff {
  id: string;
  role: Role;
  branchId: string | null;
}
export const STAFF_ROLES = ['TEACHER', 'BRANCH_ADMIN', 'SUPER_ADMIN'] as const;
export const isStaff = (role: Role): boolean => (STAFF_ROLES as readonly Role[]).includes(role);

const NOBODY = { id: { in: [] as string[] } };
/** Admins reach every group, branch admins their branch, teachers their own groups. Students and parents reach none. */
export const groupScope = (staff: Staff) => {
  if (staff.role === 'SUPER_ADMIN') return {};
  if (staff.role === 'TEACHER') return { teacherId: staff.id };
  if (staff.role !== 'BRANCH_ADMIN' || !staff.branchId) return NOBODY;
  return { branchId: staff.branchId };
};
/** Students this member of staff may read and grade. */
export const studentScope = (staff: Staff) => {
  if (staff.role === 'SUPER_ADMIN') return {};
  if (staff.role === 'BRANCH_ADMIN' && staff.branchId) return { branchId: staff.branchId };
  return { enrollments: { some: { active: true, group: groupScope(staff) } } };
};
export const assertTeaches = async (tx: Db | Tx, staff: Staff, userId: string): Promise<void> => {
  if (!isStaff(staff.role) || !(await tx.user.count({ where: { id: userId, role: 'STUDENT', ...studentScope(staff) } }))) throw new DomainError('NOT_ALLOWED');
};
export const assertSuper = (staff: Staff): void => {
  if (staff.role !== 'SUPER_ADMIN') throw new DomainError('NOT_ALLOWED');
};
/** The rule for everything a student makes: the owner, their teachers and the admins above them. */
export const canReadWork = async (db: Db | Tx, viewer: Staff, ownerId: string): Promise<boolean> =>
  viewer.id === ownerId || (isStaff(viewer.role) && (await db.user.count({ where: { id: ownerId, ...studentScope(viewer) } })) > 0);

/** Children of the KIDS track are pre-moderated. A student without any group is treated as one, because the age is unknown. */
export const isKid = async (tx: Db | Tx, userId: string): Promise<boolean> => {
  const tracks = await tx.enrollment.findMany({ where: { userId, active: true }, select: { group: { select: { course: { select: { track: true } } } } } });
  return tracks.length === 0 || tracks.some((row) => row.group.course.track === 'KIDS');
};
