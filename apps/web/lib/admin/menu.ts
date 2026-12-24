import { moderationScope, studentScope } from '@voyage/db';
import { cache } from 'react';
import { RESOURCES, type ResourceKey } from '@/lib/admin/resources';
import { countReviews } from '@/lib/admin/reviews';
import { db } from '@/lib/db';
import { ADMINS, currentUser, STAFF, type SessionUser } from '@/lib/session';

const SUPER = ['SUPER_ADMIN'] as const;
/** Every screen of the staff panel in the order of the menu. The page itself checks the role again. */
const SCREENS = {
  teaching: [
    ['timetable', STAFF],
    ['groups', STAFF],
    ['attendance', STAFF],
    ['homework', STAFF],
    ['extra-classes', STAFF],
    ['events', STAFF],
    ['contests', SUPER],
    ['moderation', STAFF],
  ],
  school: [
    ['users', ADMINS],
    ['payments', ADMINS],
    ['debts', ADMINS],
    ['orders', ADMINS],
    ['broadcast', ADMINS],
    ['analytics', ADMINS],
  ],
  system: [
    ['data', STAFF],
    ['seasons', SUPER],
    ['economy', SUPER],
    ['flags', SUPER],
    ['content', SUPER],
    ['requests', SUPER],
    ['audit', SUPER],
  ],
} as const;
export type MenuSection = keyof typeof SCREENS;
export type Screen = (typeof SCREENS)[MenuSection][number][0];
export interface MenuGroup {
  section: MenuSection;
  items: { key: Screen; count: number }[];
}
export type Waiting = Partial<Record<Screen, number>>;

export const tablesFor = (user: SessionUser) =>
  (Object.keys(RESOURCES) as ResourceKey[]).filter((key) => (RESOURCES[key].roles as readonly string[]).includes(user.role));

/** Work that waits for this member of staff. Counted once per request: the menu and the page show the same numbers. */
export const getWaiting = cache(async (): Promise<Waiting> => {
  const user = (await currentUser())!;
  const wide = user.role !== 'TEACHER';
  const boss = user.role === 'SUPER_ADMIN';
  const pending = { state: 'PENDING' as const, user: moderationScope(user) };
  const [reviews, posts, comments, classes, orders, requests] = await Promise.all([
    countReviews(user),
    db().post.count({ where: pending }),
    db().comment.count({ where: pending }),
    db().extraClass.count({ where: { state: 'REQUESTED', user: studentScope(user) } }),
    wide ? db().purchase.count({ where: { state: 'ACCEPTED', product: { kind: 'PHYSICAL' }, user: studentScope(user) } }) : 0,
    boss ? db().dataRequest.count({ where: { state: 'OPEN' } }) : 0,
  ]);
  return {
    homework: reviews.homework + reviews.speaking + reviews.writing,
    moderation: posts + comments,
    'extra-classes': classes,
    orders,
    requests,
  };
});

export const getMenu = async (user: SessionUser): Promise<MenuGroup[]> => {
  const waiting = await getWaiting();
  return (Object.keys(SCREENS) as MenuSection[]).flatMap((section) => {
    const items = SCREENS[section]
      .filter(([key, roles]) => (roles as readonly string[]).includes(user.role) && (key !== 'data' || tablesFor(user).length > 0))
      .map(([key]) => ({ key, count: waiting[key] ?? 0 }));
    return items.length ? [{ section, items }] : [];
  });
};
