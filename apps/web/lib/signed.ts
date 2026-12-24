import { createHmac, timingSafeEqual } from 'node:crypto';
import { env } from './env';

const sign = (purpose: string, text: string) => createHmac('sha256', env().SESSION_SECRET).update(`${purpose}:${text}`).digest('base64url');
/** A value the browser carries back unchanged. It is readable but cannot be edited. */
export const seal = (purpose: string, value: unknown): string => {
  const text = Buffer.from(JSON.stringify(value)).toString('base64url');
  return `${text}.${sign(purpose, text)}`;
};
export const unseal = <T>(purpose: string, token: string): T | null => {
  const [text = '', mark = ''] = token.split('.');
  const [given, real] = [Buffer.from(mark), Buffer.from(sign(purpose, text))];
  return given.length === real.length && timingSafeEqual(given, real) ? (JSON.parse(Buffer.from(text, 'base64url').toString()) as T) : null;
};
