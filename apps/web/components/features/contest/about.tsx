import { CEFR_NAMES, economyConfig, formatNumber, pick, titleOf } from '@voyage/shared';
import { Check } from 'lucide-react';
import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { ActionButton } from '@/components/features/action-button';
import { Markdown } from '@/components/ui/markdown';
import type { ContestView } from '@/lib/contest';
import { db } from '@/lib/db';

/** The brief: what to do, who may take part, the prizes and the topics. */
export async function ContestAbout({ view: { user, contest, seat, team } }: { view: ContestView }) {
  const [t, common, locale] = [await getTranslations('contest'), await getTranslations('common'), await getLocale()];
  const topics = await db().contestTopic.findMany({ where: { eventId: contest.id }, orderBy: { order: 'asc' } });
  const prizes = contest.prizes.length ? contest.prizes : economyConfig.contest.prizes;
  const open = contest.phase === 'REGISTRATION';
  const choosing = Boolean(seat?.captain) && (open || contest.phase === 'EVENT_DAY');
  const api = `/api/contests/${contest.id}`;
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="space-y-5">
        <section className="card space-y-3">
          <h3 className="text-lg font-bold">{t('brief')}</h3>
          <Markdown text={pick(contest, 'description', locale) || t('noBrief')} />
          {contest.sample && <p className="text-muted text-sm">{common('sample')}</p>}
        </section>
        {topics.length > 0 && (
          <section className="space-y-3">
            <div>
              <h3 className="text-lg font-bold">{t('topics')}</h3>
              {user?.role === 'STUDENT' && (
                <p className="text-muted">{t(choosing ? 'topicChoose' : seat && !seat.captain ? 'topicCaptain' : seat ? 'topicLocked' : 'topicNeedsEntry')}</p>
              )}
            </div>
            <ul className="space-y-3">
              {topics.map((topic) => (
                <li key={topic.id} className={`card flex flex-wrap items-center gap-4 ${team?.topicId === topic.id ? 'outline-primary outline-2' : ''}`}>
                  <div className="min-w-0 flex-1 basis-60">
                    <h4 className="font-bold" lang="en">
                      {titleOf(topic, locale)}
                    </h4>
                    <p className="text-muted">{pick(topic, 'description', locale)}</p>
                  </div>
                  <span className="bg-surface-2 rounded-control px-2.5 py-1 text-sm font-semibold">{CEFR_NAMES[topic.level]}</span>
                  {team?.topicId === topic.id ? (
                    <span className="text-success inline-flex min-h-11 items-center gap-1 font-semibold">
                      <Check className="size-5" aria-hidden="true" />
                      {t('chosen')}
                    </span>
                  ) : (
                    choosing && <ActionButton label={t('choose')} path={`${api}/team`} method="PATCH" body={{ action: 'topic', topicId: topic.id }} />
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
      <aside className="space-y-5">
        <section className="card space-y-3">
          <h3 className="font-bold">{t('who')}</h3>
          <p>{contest.maxTeam > 1 ? t('teamSize', { min: contest.minTeam, max: contest.maxTeam }) : t('solo')}</p>
          {!user && (
            <Link href="/login" className="btn btn-primary w-full">
              {t('signInToJoin')}
            </Link>
          )}
          {user?.role === 'STUDENT' &&
            (seat ? (
              <>
                <p className="text-success font-semibold">{team!.solo ? t('entered') : t('inTeam', { name: team!.name })}</p>
                {team!.solo && open && (
                  <ActionButton
                    label={t('withdraw')}
                    path={`${api}/team`}
                    method="DELETE"
                    className="btn btn-secondary w-full"
                    confirm={{ title: t('withdraw'), text: t('withdrawText') }}
                  />
                )}
              </>
            ) : open ? (
              <div className="grid gap-2">
                {contest.minTeam === 1 && <ActionButton label={t('enterSolo')} path={`${api}/entry`} className="btn btn-sun w-full" done={t('entered')} />}
                {contest.maxTeam > 1 && (
                  <Link href={`/contests/${contest.slug}?tab=team`} className="btn btn-secondary w-full">
                    {t('enterTeam')}
                  </Link>
                )}
              </div>
            ) : (
              <p className="text-muted">{t('closed')}</p>
            ))}
        </section>
        <section className="card space-y-2">
          <h3 className="font-bold">{t('prizes')}</h3>
          <ol className="space-y-1">
            {prizes.map((prize, index) => (
              <li key={index} className="flex justify-between gap-3">
                {t('place', { place: index + 1 })}
                <span className="text-coin font-bold tabular-nums">{formatNumber(prize)} COIN</span>
              </li>
            ))}
          </ol>
          {contest.maxTeam > 1 && <p className="text-muted text-sm">{t('prizeNote')}</p>}
        </section>
      </aside>
    </div>
  );
}
