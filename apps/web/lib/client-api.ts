import type { ApiCode, RouteTypes } from './api';

export interface ApiFailure {
  ok: false;
  code: ApiCode | 'OFFLINE';
  /** Already in the reader's language. Missing only when the browser is offline. */
  message?: string;
  fields?: Record<string, string[]>;
}
export type ApiResult<T> = { ok: true; data: T } | ApiFailure;
type Envelope<T> = { ok: true; data: T } | { ok: false; error: { code: ApiCode; message: string; fields?: Record<string, string[]> } };

/** Every answer of the site has this shape; anything else (a proxy page, a cut connection) counts as a failure. */
export const readEnvelope = <T>(json: unknown): ApiResult<T> => {
  const value = json as Envelope<T> | null;
  if (typeof value !== 'object' || value === null || typeof value.ok !== 'boolean' || !('data' in value || 'error' in value))
    return { ok: false, code: 'INTERNAL' };
  return value.ok ? value : { ok: false, ...value.error };
};

export const callApi = async <T = null>(path: string, body?: unknown, method = 'POST'): Promise<ApiResult<T>> => {
  try {
    const response = await fetch(path, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const result = readEnvelope<T>(await response.json());
    if (!result.ok && result.code === 'UNAUTHENTICATED') window.location.reload();
    return result;
  } catch {
    return { ok: false, code: 'OFFLINE' };
  }
};

/** What JSON does to a value: dates arrive as text, functions and `undefined` disappear. */
export type Json<T> = T extends Date
  ? string
  : T extends (infer Item)[]
    ? Json<Item>[]
    : T extends object
      ? { [Key in keyof T as T[Key] extends (...args: never[]) => unknown ? never : Key]: Json<T[Key]> }
      : T extends undefined | void
        ? null
        : T;
type BodyOf<Route> = Route extends RouteTypes<infer Body, unknown> ? Body : never;
type DataOf<Route> = Route extends RouteTypes<unknown, infer Data> ? Json<Awaited<Data>> : never;
/**
 * The typed client: request and answer types come from the route itself, which validates with the same Zod schema.
 * `callRoute<typeof POST>('/api/surveys', { … })` with `import type { POST } from '@/app/api/surveys/route'`.
 */
export const callRoute = <Route extends RouteTypes<unknown, unknown>>(path: string, body: BodyOf<Route>, method = 'POST'): Promise<ApiResult<DataOf<Route>>> =>
  callApi<DataOf<Route>>(path, body, method);

/** For TanStack Query, which wants a failed request to be thrown. */
export class RequestFailed extends Error {
  constructor(readonly failure: ApiFailure) {
    super(failure.code);
  }
}
export const getJson = async <T>(path: string): Promise<T> => {
  const result = await callApi<T>(path, undefined, 'GET');
  if (!result.ok) throw new RequestFailed(result);
  return result.data;
};
