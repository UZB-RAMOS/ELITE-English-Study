import { db } from '@/lib/db';

/** For the container and the load balancer: the process answers and reaches its database. */
export const GET = async () => {
  try {
    await db().$queryRaw`SELECT 1`;
    return Response.json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return Response.json({ ok: false }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
  }
};
