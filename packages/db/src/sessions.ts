import { createHmac } from 'node:crypto';
import type { Db } from './client';

export const SESSION_COOKIE = 'session';
/** The database stores only an HMAC of the token, so a leaked table cannot be used to sign in. */
export const hashSessionToken = (token: string, secret: string): string => createHmac('sha256', secret).update(token).digest('hex');

/** Shared by the site and the realtime service. Returns null for missing, expired and deactivated accounts. */
export const findSessionUser = async (db: Db, token: string, secret: string) => {
  const session = await db.session.findUnique({
    where: { tokenHash: hashSessionToken(token, secret) },
    select: {
      expiresAt: true,
      user: {
        select: {
          id: true,
          role: true,
          name: true,
          surname: true,
          publicName: true,
          placement: true,
          cefr: true,
          mode: true,
          level: true,
          branchId: true,
          active: true,
          theme: true,
          locale: true,
          reduceMotion: true,
          mascot: true,
          telegramId: true,
          mustChangePassword: true,
        },
      },
    },
  });
  return !session || session.expiresAt < new Date() || !session.user.active ? null : session.user;
};
