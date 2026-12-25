import { randomUUID } from 'node:crypto';
import { DomainError, syncAchievements, type DomainCode, type Role } from '@voyage/db';
import { getTranslations } from 'next-intl/server';
import { after, NextResponse } from 'next/server';
import { z } from 'zod';
import { db } from './db';
import { env } from './env';
import { log, withRequestId } from './log';
import { hit } from './rate-limit';
import { currentUser, type SessionUser } from './session';

export type ApiCode =
  | DomainCode
  | 'BAD_REQUEST'
  | 'UNAUTHENTICATED'
  | 'FORBIDDEN'
  | 'RATE_LIMITED'
  | 'BAD_CREDENTIALS'
  | 'INTERNAL'
  | 'WRONG_PASSWORD'
  | 'SAME_PASSWORD'
  | 'FILE_REJECTED'
  | 'FILE_TOO_LARGE'
  | 'FILE_INFECTED'
  | 'NOT_CONFIGURED'
  | 'NOT_MEMBER'
  | 'FEATURE_OFF';

const STATUS: Partial<Record<ApiCode, number>> = {
  BAD_REQUEST: 400,
  UNAUTHENTICATED: 401,
  BAD_CREDENTIALS: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  FILE_TOO_LARGE: 413,
  RATE_LIMITED: 429,
  INTERNAL: 500,
  NOT_CONFIGURED: 503,
  FEATURE_OFF: 503,
};
type Fields = Record<string, string[]>;

/** The only two shapes an answer can have. The browser checks every answer against the same schema. */
export class ApiError extends Error {
  constructor(
    readonly code: ApiCode,
    readonly fields?: Fields,
    readonly retryAfter?: number,
  ) {
    super(code);
    this.name = 'ApiError';
  }
}

const failure = async (code: ApiCode, fields?: Fields, retryAfter?: number) => {
  const t = await getTranslations('errors');
  return NextResponse.json(
    { ok: false, error: { code, message: t(code), ...(fields && { fields }) } },
    { status: STATUS[code] ?? 409, headers: retryAfter ? { 'Retry-After': String(retryAfter) } : undefined },
  );
};

/** Browsers always send Origin on cross-site writes, so a mismatch means the request was forged. */
const assertSameOrigin = (request: Request) => {
  if (request.method === 'GET' || request.method === 'HEAD') return;
  if (request.headers.get('origin') !== new URL(env().APP_URL).origin) throw new ApiError('FORBIDDEN');
};

interface Options<Schema extends z.ZodType, Public extends boolean> {
  body?: Schema;
  public?: Public;
  roles?: readonly Role[];
  /** Writes per minute for one account. */
  perMinute?: number;
}
interface Context<Schema extends z.ZodType, Public extends boolean> {
  request: Request;
  body: z.infer<Schema>;
  params: Record<string, string>;
  user: Public extends true ? SessionUser | null : SessionUser;
}
/** What `callRoute` needs to know about a handler. The property never exists at run time. */
export interface RouteTypes<Body, Data> {
  readonly $types?: { body: Body; data: Data };
}
type Handler<Body, Data> = ((request: Request, context: { params: Promise<Record<string, string>> }) => Promise<Response>) & RouteTypes<Body, Data>;

/** Wraps a route handler with origin check, session, role, rate limit, body validation, request id and one envelope. */
export const api = <Data, Schema extends z.ZodType = z.ZodUndefined, Public extends boolean = false>(
  options: Options<Schema, Public>,
  handler: (context: Context<Schema, Public>) => Promise<Data> | Data,
): Handler<z.input<Schema>, Data> => {
  const run = async (request: Request, params: Promise<Record<string, string>>): Promise<Response> => {
    assertSameOrigin(request);
    const user = await currentUser();
    if (!options.public && !user) throw new ApiError('UNAUTHENTICATED');
    if (options.roles && (!user || !options.roles.includes(user.role))) throw new ApiError('FORBIDDEN');
    if (user && request.method !== 'GET') {
      const limit = await hit(`write:${user.id}:${new URL(request.url).pathname}`, options.perMinute ?? 60, 60);
      if (!limit.ok) throw new ApiError('RATE_LIMITED', undefined, limit.retryAfter);
    }
    let body: unknown;
    if (options.body) {
      const parsed = options.body.safeParse(await request.json().catch(() => undefined));
      if (!parsed.success) throw new ApiError('BAD_REQUEST', z.flattenError(parsed.error).fieldErrors as Fields);
      body = parsed.data;
    }
    // Badges are granted after the answer is sent, so no action waits for them.
    if (user?.role === 'STUDENT' && request.method !== 'GET')
      after(() => syncAchievements(db(), user.id).catch((error: unknown) => log.error('Achievements were not updated', { error })));
    const result = await handler({ request, body, params: await params, user } as Context<Schema, Public>);
    // Streams and files are already a Response; everything else becomes the envelope.
    return result instanceof Response ? result : NextResponse.json({ ok: true, data: result ?? null });
  };
  return async (request, { params }) => {
    const id = request.headers.get('x-request-id') ?? randomUUID();
    return withRequestId(id, async () => {
      const started = performance.now();
      const response = await run(request, params).catch(async (error: unknown) => {
        if (error instanceof ApiError) return failure(error.code, error.fields, error.retryAfter);
        if (error instanceof DomainError) return failure(error.code);
        log.error('Unhandled API error', { path: new URL(request.url).pathname, error });
        return failure('INTERNAL');
      });
      if (request.method !== 'GET' || response.status >= 500)
        log.info('request', {
          method: request.method,
          path: new URL(request.url).pathname,
          status: response.status,
          ms: Math.round(performance.now() - started),
        });
      response.headers.set('X-Request-Id', id);
      return response;
    });
  };
};
