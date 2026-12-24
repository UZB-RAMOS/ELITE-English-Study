import { economyConfig, formatLongDate, formatTime, titleOf } from '@voyage/shared';
import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import type { ContestView } from '@/lib/contest';
import { mediaUrl } from '@/lib/media';
import { fileUrl } from '@/lib/storage';
import { SubmissionForm } from './submission-form';

/** Handing in the entry. Every save is a version, so two members never lose each other's text. */
export async function ContestWork({ view: { contest, seat, team } }: { view: ContestView }) {
  const [t, locale] = [await getTranslations('contest'), await getLocale()];
  if (!seat || !team)
    return (
      <div className="card space-y-3">
        <p>{t('workNeedsEntry')}</p>
        <Link href={`/contests/${contest.slug}`} className="btn btn-primary">
          {t('tab.about')}
        </Link>
      </div>
    );
  const work = team.submission;
  const open = contest.phase === 'EVENT_DAY' && contest.endsAt > new Date();
  const versions = ((work?.history ?? []) as unknown as { version: number; at: string; by: string; title: string }[]).toReversed();
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="space-y-4">
        {open ? (
          <SubmissionForm
            key={work?.version ?? 0}
            contestId={contest.id}
            kind={contest.kind}
            captain={seat.captain}
            recordings={economyConfig.recordings}
            saved={
              work && {
                title: work.title,
                description: work.description,
                link: work.link,
                images: work.images.map((key) => ({ key, url: fileUrl(key) })),
                audio: mediaUrl(work.audioKey),
              }
            }
          />
        ) : (
          <p className="card">{t(contest.phase === 'REGISTRATION' ? 'workLater' : 'workClosed')}</p>
        )}
      </div>
      <aside className="space-y-5">
        <section className="card space-y-1">
          <h3 className="font-bold">{t('deadline')}</h3>
          <p>
            {formatLongDate(contest.endsAt, locale)}, {formatTime(contest.endsAt)}
          </p>
          <p className={work?.submittedAt ? 'text-success font-semibold' : 'text-muted'}>{t(work?.submittedAt ? 'sent' : work ? 'draft' : 'noWork')}</p>
        </section>
        <section className="card space-y-1">
          <h3 className="font-bold">{t('topic')}</h3>
          <p>{team.topic ? titleOf(team.topic, locale) : t('noTopic')}</p>
        </section>
        {versions.length > 0 && (
          <details className="card">
            <summary className="min-h-11 cursor-pointer content-center font-bold">{t('versions', { count: versions.length })}</summary>
            <ol className="divide-border divide-y">
              {versions.map((item) => (
                <li key={item.version} className="py-2 text-sm">
                  <span className="font-medium break-words">
                    {item.version}. {item.title}
                  </span>
                  <span className="text-muted block">
                    {item.by}, {formatTime(new Date(item.at))}
                  </span>
                </li>
              ))}
            </ol>
          </details>
        )}
      </aside>
    </div>
  );
}
