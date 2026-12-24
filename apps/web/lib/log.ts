import { AsyncLocalStorage } from 'node:async_hooks';

/** One JSON line per event. Every line of one request carries the same id, also the lines written deep inside a service. */
const request = new AsyncLocalStorage<string>();
export const withRequestId = <T>(id: string, work: () => Promise<T>): Promise<T> => request.run(id, work);

const SECRET = /password|token|secret|authorization|cookie|payload|apikey|api_key/i;
const clean = (value: unknown, depth = 0): unknown => {
  if (value instanceof Error) return { name: value.name, message: value.message, stack: value.stack?.split('\n').slice(0, 6).join('\n') };
  if (typeof value !== 'object' || value === null || depth > 3) return value;
  if (Array.isArray(value)) return value.slice(0, 20).map((item) => clean(item, depth + 1));
  return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, SECRET.test(key) ? '[hidden]' : clean(item, depth + 1)]));
};
type Level = 'info' | 'warn' | 'error';
const write = (level: Level) => (message: string, details?: Record<string, unknown>) =>
  console[level](
    JSON.stringify({ time: new Date().toISOString(), level, service: 'web', requestId: request.getStore(), message, ...(clean(details ?? {}) as object) }),
  );
export const log = { info: write('info'), warn: write('warn'), error: write('error') };
