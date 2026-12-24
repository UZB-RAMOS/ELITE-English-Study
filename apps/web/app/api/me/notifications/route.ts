import { NotificationType } from '@voyage/db';
import { z } from 'zod';
import { api } from '@/lib/api';
import { db } from '@/lib/db';

const PAGE = 20;
export const GET = api({}, async ({ user, request }) => {
  const query = new URL(request.url).searchParams;
  const cursor = query.get('cursor');
  const type = Object.values(NotificationType).find((item) => item === query.get('type'));
  const rows = await db().notification.findMany({
    where: { userId: user.id, type, ...(query.get('unread') === '1' && { readAt: null }) },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: PAGE + 1,
    ...(cursor && { cursor: { id: cursor }, skip: 1 }),
    select: { id: true, type: true, params: true, href: true, readAt: true, createdAt: true },
  });
  const items = rows.slice(0, PAGE);
  return { items, next: rows.length > PAGE ? items.at(-1)!.id : null };
});

/** Without ids everything becomes read. */
const body = z.object({ ids: z.array(z.string().max(40)).max(100).optional() });
export const POST = api({ body }, async ({ user, body: { ids } }) => {
  await db().notification.updateMany({ where: { userId: user.id, readAt: null, ...(ids && { id: { in: ids } }) }, data: { readAt: new Date() } });
});
