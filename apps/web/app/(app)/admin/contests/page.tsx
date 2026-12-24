import { formatShortDate, titleOf, TITLES } from '@voyage/shared';
import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { PostForm } from '@/components/admin/post-form';
import { AdminPage, TableCard } from '@/components/admin/shell';
import { ActionButton } from '@/components/features/action-button';
import { Empty } from '@/components/ui/empty';
import { LinkTabs } from '@/components/ui/link-tabs';
import { db } from '@/lib/db';
import { requireUser } from '@/lib/session';

const STEPS = ['REGISTRATION', 'EVENT_DAY', 'VOTING'] as const;
export default async function AdminContest({ searchParams }: PageProps<'/admin/contests'>) {
  const [, query, t, locale] = [await requireUser('SUPER_ADMIN'), await searchParams, await getTranslations('admin'), await getLocale()];
  const contests = await db().contest.findMany({ orderBy: { startsAt: 'desc' }, take: 10 });
  const contest = contests.find((item) => item.id === query.contest) ?? contests[0];
  const teams = contest
    ? await db().team.findMany({
        where: { eventId: contest.id },
        orderBy: [{ place: { sort: 'asc', nulls: 'last' } }, { name: 'asc' }],
        include: {
          branch: { select: { name: true } },
          topic: { select: TITLES },
          submission: { select: { title: true, submittedAt: true } },
          _count: { select: { members: true, votes: true } },
        },
      })
    : [];
  const path = `/api/admin/contests/${contest?.id}`;
  return (
    <AdminPage
      title={t('screen.contests')}
      actions={
        <>
          <Link href="/admin/data/contests" className="btn btn-secondary">
            {t('resource.contests')}
          </Link>
          <Link href="/admin/data/contestTopics" className="btn btn-secondary">
            {t('resource.contestTopics')}
          </Link>
        </>
      }
    >
      {!contest ? (
        <Empty text={t('empty')} />
      ) : (
        <>
          <LinkTabs
            label={t('screen.contests')}
            tabs={contests.map((item) => ({ href: `/admin/contests?contest=${item.id}`, label: titleOf(item, locale), active: item.id === contest.id }))}
          />
          {/* The key closes an open question when another contest is chosen, so an answer never lands on the wrong one. */}
          <section key={contest.id} className="card space-y-4">
            <h2 className="text-lg font-bold">{t('phase', { name: t(`option.${contest.phase}`) })}</h2>
            <p className="text-muted">
              {formatShortDate(contest.startsAt)} – {formatShortDate(contest.endsAt)}
            </p>
            {contest.phase === 'RESULTS' ? (
              <p className="text-success font-medium">{t('published')}</p>
            ) : (
              <div className="flex flex-wrap gap-3">
                {STEPS.filter((phase) => phase !== contest.phase).map((phase) => (
                  <ActionButton
                    key={phase}
                    label={t(`option.${phase}`)}
                    path={path}
                    body={{ action: 'phase', phase }}
                    confirm={{ title: t('phaseTitle', { contest: titleOf(contest, locale), name: t(`option.${phase}`) }), text: t(`phaseText.${phase}`) }}
                  />
                ))}
                {contest.phase === 'VOTING' && (
                  <ActionButton
                    label={t('publish')}
                    path={path}
                    body={{ action: 'publish' }}
                    className="btn btn-primary"
                    confirm={{
                      title: t('publishTitle', { contest: titleOf(contest, locale) }),
                      text: t('publishText'),
                      typed: { word: contest.slug, label: t('typeWord', { word: contest.slug }) },
                    }}
                  />
                )}
              </div>
            )}
          </section>
          {teams.length === 0 ? (
            <Empty text={t('empty')} />
          ) : (
            <TableCard
              label={titleOf(contest, locale)}
              head={(['team', 'topic', 'entry', 'votes', 'score', 'confirmed'] as const).map((key) => t(`teams.${key}`))}
            >
              {teams.map((team) => (
                <tr key={team.id}>
                  <td className="px-4 py-3 font-medium">
                    {team.place && `${team.place}. `}
                    {team.name}
                    <span className="text-muted block font-normal">
                      {team.branch.name}, {t('groupSize', { count: team._count.members })}
                    </span>
                  </td>
                  <td className="px-4 py-3">{team.topic ? titleOf(team.topic, locale) : '—'}</td>
                  <td className="px-4 py-3">
                    {team.submission ? (
                      <Link href={`/contests/${contest.slug}/gallery/${team.id}`} className="text-accent font-medium underline">
                        {team.submission.title}
                      </Link>
                    ) : (
                      '—'
                    )}
                    {team.submission && !team.submission.submittedAt && <span className="text-warning block text-sm">{t('teams.draft')}</span>}
                  </td>
                  <td className="px-4 py-3 tabular-nums">{team._count.votes}</td>
                  <td className="px-4 py-2">
                    {contest.phase === 'VOTING' && team.submission?.submittedAt ? (
                      <PostForm
                        key={team.score}
                        path={path}
                        submit={t('save')}
                        success={t('saved')}
                        extra={{ action: 'score', teamId: team.id }}
                        keep
                        className="flex items-center gap-2"
                      >
                        <input
                          type="number"
                          name="score"
                          step="0.1"
                          min={0}
                          max={1000}
                          defaultValue={team.score ?? ''}
                          required
                          aria-label={`${t('teams.score')}: ${team.name}`}
                          className="field w-24"
                        />
                      </PostForm>
                    ) : (
                      (team.score ?? '—')
                    )}
                  </td>
                  <td className="px-4 py-2">
                    {contest.phase === 'REGISTRATION' ? (
                      <ActionButton
                        label={t(team.confirmed ? 'unconfirm' : 'confirmTeam')}
                        path={path}
                        body={{ action: 'confirm', teamId: team.id, confirmed: !team.confirmed }}
                      />
                    ) : (
                      t(team.confirmed ? 'yes' : 'no')
                    )}
                  </td>
                </tr>
              ))}
            </TableCard>
          )}
        </>
      )}
    </AdminPage>
  );
}
