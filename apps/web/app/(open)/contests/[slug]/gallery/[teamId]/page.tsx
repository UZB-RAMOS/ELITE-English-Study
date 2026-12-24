import { canReadFile, isStaff } from '@voyage/db';
import { titleOf } from '@voyage/shared';
import { ArrowLeft, ExternalLink } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import { AudioPlayer } from '@/components/practice/audio-player';
import { Picture } from '@/components/ui/picture';
import { loadContest } from '@/lib/contest';
import { db } from '@/lib/db';
import { requireFeature } from '@/lib/features';
import { fileUrl } from '@/lib/storage';

export const metadata: Metadata = { robots: { index: false } };

/** One entry. Everyone reads it while the gallery is open; staff also see it earlier, and only they and the team hear the voice. */
export default async function EntryPage({ params }: PageProps<'/contests/[slug]/gallery/[teamId]'>) {
  await requireFeature('contests');
  const { slug, teamId } = await params;
  const [view, t, locale] = [await loadContest(slug), await getTranslations('contest'), await getLocale()];
  if (!view) notFound();
  const staff = Boolean(view.user && isStaff(view.user.role));
  const open = view.contest.phase === 'VOTING' || view.contest.phase === 'RESULTS';
  const team =
    open || staff
      ? await db().team.findFirst({
          where: { id: teamId, eventId: view.contest.id, submission: staff ? { isNot: null } : { submittedAt: { not: null } } },
          include: { branch: true, topic: true, submission: true, _count: { select: { votes: true } } },
        })
      : null;
  if (!team?.submission) notFound();
  const work = team.submission;
  const listens = work.audioKey && view.user && (await canReadFile(db(), view.user, work.audioKey));
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <Link href={`/contests/${slug}?tab=gallery`} className="text-accent inline-flex min-h-11 items-center gap-1 font-medium">
        <ArrowLeft className="size-4" aria-hidden="true" />
        {t('tab.gallery')}
      </Link>
      <article className="card space-y-4">
        <div>
          <h1 className="page-title break-words">{work.title}</h1>
          <p className="text-muted">
            {team.name}, {team.branch.name}
          </p>
        </div>
        {team.topic && (
          <p>
            <span className="text-muted">{t('topic')}:</span> {titleOf(team.topic, locale)}
          </p>
        )}
        <p className="break-words whitespace-pre-line">{work.description}</p>
        {listens && <AudioPlayer src={fileUrl(work.audioKey!)} />}
        {work.link && (
          <a href={work.link} target="_blank" rel="noopener noreferrer nofollow ugc" className="btn btn-secondary">
            <ExternalLink className="size-5" aria-hidden="true" />
            {t('openLink')}
          </a>
        )}
        <div className="grid gap-4 empty:hidden sm:grid-cols-2">
          {work.images.map((key, index) => (
            <Picture
              unoptimized
              key={key}
              src={fileUrl(key, { open })}
              alt={t('picture', { number: index + 1 })}
              width={800}
              height={600}
              className="rounded-control bg-surface-2 h-auto w-full"
            />
          ))}
        </div>
        <p className="font-bold tabular-nums">{t('votes', { count: team._count.votes })}</p>
      </article>
    </div>
  );
}
