import { cache } from 'react';
import { db } from './db';
import { currentUser } from './session';

/** What every view of one contest needs: the reader, the contest and the entry of the reader. */
export const loadContest = cache(async (slug: string) => {
  const [user, contest] = await Promise.all([currentUser(), db().contest.findUnique({ where: { slug } })]);
  if (!contest) return null;
  const seat =
    user?.role === 'STUDENT'
      ? await db().teamMember.findUnique({
          where: { eventId_userId: { eventId: contest.id, userId: user.id } },
          include: {
            team: {
              include: {
                topic: true,
                branch: { select: { name: true } },
                submission: true,
                members: { orderBy: [{ captain: 'desc' }, { createdAt: 'asc' }], include: { user: { select: { id: true, publicName: true } } } },
              },
            },
          },
        })
      : null;
  return { user, contest, seat, team: seat?.team ?? null };
});
export type ContestView = NonNullable<Awaited<ReturnType<typeof loadContest>>>;
