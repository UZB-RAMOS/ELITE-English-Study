import { titleOf } from '@voyage/shared';
import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { ActionButton } from '@/components/features/action-button';
import { Empty } from '@/components/ui/empty';
import { Picture } from '@/components/ui/picture';
import type { ContestView } from '@/lib/contest';
import { db } from '@/lib/db';
import { fileUrl } from '@/lib/storage';

type Query = Record<string, string | string[] | undefined>;
export async function ContestGallery({ view: { user, contest }, query }: { view: ContestView; query: Query }) {
  const [t, locale] = [await getTranslations('contest'), await getLocale()];
  if (contest.phase !== 'VOTING' && contest.phase !== 'RESULTS') return <Empty text={t('galleryLater')} />;
  const chosen = (name: string) => (typeof query[name] === 'string' && query[name]) || undefined;
  const [teams, branches, topics, vote] = await Promise.all([
    db().team.findMany({
      where: { eventId: contest.id, submission: { submittedAt: { not: null } }, branchId: chosen('branch'), topicId: chosen('topic') },
      orderBy: [{ votes: { _count: 'desc' } }, { name: 'asc' }],
      include: {
        branch: { select: { name: true } },
        topic: true,
        submission: { select: { title: true, description: true, images: true } },
        members: { select: { userId: true } },
        _count: { select: { votes: true } },
      },
    }),
    db().branch.findMany({ orderBy: { name: 'asc' }, select: { id: true, name: true } }),
    db().contestTopic.findMany({ where: { eventId: contest.id }, orderBy: { order: 'asc' } }),
    user ? db().vote.findUnique({ where: { eventId_userId: { eventId: contest.id, userId: user.id } } }) : null,
  ]);
  const voting = contest.phase === 'VOTING';
  const select = (name: 'branch' | 'topic', all: string, items: { id: string; name: string }[]) => (
    <label className="grid min-w-0 gap-1 text-sm font-medium">
      <span>{t(name)}</span>
      <select name={name} defaultValue={chosen(name) ?? ''} className="field">
        <option value="">{all}</option>
        {items.map((item) => (
          <option key={item.id} value={item.id}>
            {item.name}
          </option>
        ))}
      </select>
    </label>
  );
  return (
    <div className="space-y-4">
      <p className={voting ? 'text-success font-semibold' : 'text-muted'}>{t(voting ? 'votingOpen' : 'votingClosed')}</p>
      <form className="flex flex-wrap items-end gap-3">
        <input type="hidden" name="tab" value="gallery" />
        {select('branch', t('allBranches'), branches)}
        {topics.length > 0 &&
          select(
            'topic',
            t('allTopics'),
            topics.map((topic) => ({ id: topic.id, name: titleOf(topic, locale) })),
          )}
        <button type="submit" className="btn btn-secondary">
          {t('filter')}
        </button>
        <p className="text-muted self-center sm:ml-auto">{t('works', { count: teams.length })}</p>
      </form>
      {teams.length === 0 ? (
        <Empty text={t('noWorks')} />
      ) : (
        <ul className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-2 xl:grid-cols-3">
          {teams.map(({ submission, ...team }) => {
            const work = submission!;
            const own = team.members.some((member) => member.userId === user?.id);
            return (
              <li key={team.id} className="card flex flex-col gap-3">
                {work.images[0] && (
                  <Picture
                    unoptimized
                    src={fileUrl(work.images[0], { open: true })}
                    alt={t('pictureOf', { title: work.title })}
                    width={640}
                    height={360}
                    className="rounded-control bg-surface-2 aspect-video h-auto w-full object-cover"
                  />
                )}
                <h3 className="text-lg font-bold break-words">{work.title}</h3>
                <p className="text-muted text-sm">
                  {team.name}, {team.branch.name}
                </p>
                {team.topic && <p className="text-sm font-medium">{titleOf(team.topic, locale)}</p>}
                <p className="line-clamp-4 break-words">{work.description}</p>
                <div className="mt-auto flex flex-wrap items-center gap-2 pt-1">
                  <p className="mr-auto font-bold tabular-nums">{t('votes', { count: team._count.votes })}</p>
                  <Link href={`/contests/${contest.slug}/gallery/${team.id}`} className="btn btn-secondary">
                    {t('details')}
                  </Link>
                  {voting &&
                    user?.role === 'STUDENT' &&
                    !own &&
                    (vote?.teamId === team.id ? (
                      <span className="text-success font-bold">{t('voted')}</span>
                    ) : (
                      <ActionButton label={t('vote')} path="/api/contests/votes" body={{ teamId: team.id }} className="btn btn-primary" />
                    ))}
                  {voting && !user && (
                    <Link href="/login" className="text-accent inline-flex min-h-11 items-center font-medium">
                      {t('signInToVote')}
                    </Link>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
