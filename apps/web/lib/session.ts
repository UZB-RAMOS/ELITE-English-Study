import { randomBytes } from 'node:crypto';
import { findSessionUser, hashSessionToken, SESSION_COOKIE as COOKIE, type Role } from '@voyage/db';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { cache } from 'react';
import { db } from './db';
import { env } from './env';

const DAYS = 30;

const hashToken = (token: string) => hashSessionToken(token, env().SESSION_SECRET);

export const startSession = async (userId: string, userAgent: string): Promise<void> => {
  const token = randomBytes(32).toString('base64url');
  const expiresAt = new Date(Date.now() + DAYS * 86_400_000);
  await db().session.create({ data: { userId, tokenHash: hashToken(token), userAgent: userAgent.slice(0, 200), expiresAt } });
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    secure: env().APP_URL.startsWith('https:'),
    sameSite: 'lax',
    path: '/',
    expires: expiresAt,
  });
};

export const endSession = async (): Promise<void> => {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await db().session.deleteMany({ where: { tokenHash: hashToken(token) } });
  jar.delete(COOKIE);
};

/** Cached per request. Returns null for missing, expired and deactivated accounts. */
export const currentUser = cache(async () => {
  const token = (await cookies()).get(COOKIE)?.value;
  return token ? findSessionUser(db(), token, env().SESSION_SECRET) : null;
});
export type SessionUser = NonNullable<Awaited<ReturnType<typeof currentUser>>>;

/** Layouts and pages render side by side, so a staff page must check the role itself; the layout alone does not protect it. */
export const STAFF = ['SUPER_ADMIN', 'BRANCH_ADMIN', 'TEACHER'] as const satisfies Role[];
export const ADMINS = ['SUPER_ADMIN', 'BRANCH_ADMIN'] as const satisfies Role[];

/** Where a person lands after signing in and whenever a page is not meant for them. */
/** Where each role starts. A branch administrator sits at the reception, so the front desk opens first. */
const HOMES: Record<Role, string> = {
  STUDENT: '/dashboard',
  PARENT: '/family',
  TEACHER: '/admin',
  BRANCH_ADMIN: '/admin/desk',
  SUPER_ADMIN: '/admin',
};
export const homeOf = (role: Role): string => HOMES[role];

export const requireUser = async (...roles: Role[]): Promise<SessionUser> => {
  const user = await currentUser();
  // A cookie without a session: it expired or was ended on another device. The sign-in page says so.
  if (!user) redirect((await cookies()).has(COOKIE) ? '/login?expired=1' : '/login');
  if (roles.length > 0 && !roles.includes(user.role)) redirect(homeOf(user.role));
  return user;
};
/** Pages of the student part. Nothing opens before the level is known: the placement test comes first. */
export const requireStudent = async (): Promise<SessionUser> => {
  const user = await requireUser('STUDENT');
  if (user.placement === 'NEEDED') redirect('/welcome');
  return user;
};

export const endOtherSessions = async (userId: string): Promise<void> => {
  const token = (await cookies()).get(COOKIE)?.value ?? '';
  await db().session.deleteMany({ where: { userId, tokenHash: { not: hashToken(token) } } });
};
