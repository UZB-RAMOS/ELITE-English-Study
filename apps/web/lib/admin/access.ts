import { HANDED_PASSWORD, searchKey } from '@voyage/shared';
import { z } from 'zod';

export const login = z
  .string()
  .trim()
  .regex(/^[\p{L}\d._-]{3,40}$/u);
const password = z.string().regex(HANDED_PASSWORD).optional();
/** The first thing anybody would try. */
export const notTheLogin = (given: { login?: string; password?: string }) =>
  !given.login || !given.password || searchKey(given.login) !== searchKey(given.password);
export const access = { login, password };
export const accessBody = z.object({ login: login.optional(), password }).refine(notTheLogin, { path: ['password'] });
