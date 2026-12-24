import { getMyWork, type WorkItem, type WorkState } from '@voyage/db';
import { formatShortDate, titleOf, TITLES } from '@voyage/shared';
import type { Metadata } from 'next';
import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { ReviewView } from '@/components/lesson/review';
import { AudioPlayer } from '@/components/practice/audio-player';
import { Empty } from '@/components/ui/empty';
import { LinkTabs } from '@/components/ui/link-tabs';
import { db } from '@/lib/db';
import { mediaUrl } from '@/lib/media';
import { requireStudent } from '@/lib/session';
import { fileUrl } from '@/lib/storage';

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getTranslations('nav'))('work') });
const TABS = ['plan', 'portfolio', 'files', 'drive'] as const;
const STATES: WorkState[] = ['TODO', 'LATE', 'SUBMITTED', 'RETURNED', 'GRADED'];
const TONE: Record<WorkState, string> = { TODO: 'text-muted', LATE: 'text-danger', SUBMITTED: 'text-accent', RETURNED: 'text-warning', GRADED: 'text-success' };

export default async function WorkPage({ searchParams }: PageProps<'/work'>) {
  const [user, query] = [await requireStudent(), await searchParams];
  const tab = TABS.find((item) => item === query.tab) ?? 'plan';
  const state = STATES.find((item) => item.toLowerCase() === query.state);
  const [t, nav, lessonText, upload, locale, all, voices] = await Promise.all([
    getTranslations('work'),
    getTranslations('nav'),
    getTranslations('lesson'),
    getTranslations('upload'),
    getLocale(),
    getMyWork(db(), user.id),
    tab === 'drive'
      ? db().recording.findMany({ where: { userId: user.id }, orderBy: { createdAt: 'desc' }, take: 50, include: { task: { select: TITLES } } })
      : Promise.resolve([]),
  ]);
  const items = tab === 'portfolio' ? all.filter((item) => item.state === 'GRADED') : all.filter((item) => !state || item.state === state);
  const files = all.filter((item) => item.fileKey);
  const replies = all.filter((item) => item.audioKey);
  const row = (item: WorkItem, full: boolean) => (
    <li key={`${item.kind}-${item.id}`} className="space-y-3 py-3">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <div className="min-w-0 flex-1 basis-56">
          <p className="font-semibold">{titleOf(item, locale)}</p>
          <p className="text-muted text-sm">
            {lessonText(`tab.${item.kind}`)}, {titleOf(item.lesson, locale)}
            {item.dueAt && `. ${upload('due', { date: formatShortDate(item.dueAt) })}`}
          </p>
        </div>
        <p className={`text-sm font-semibold ${TONE[item.state]}`}>
          {t(`state.${item.state}`)}
          {item.grade !== null && `: ${item.grade}`}
          {item.late && item.state !== 'LATE' && <span className="text-warning"> ({t('wasLate')})</span>}
        </p>
        <Link href={`/lessons/${item.lesson.id}?tab=${item.kind.toLowerCase()}`} className="btn btn-secondary">
          {t('open')}
        </Link>
      </div>
      {full && <ReviewView grade={item.grade} comment={item.comment} rubric={item.rubric} reply={mediaUrl(item.audioKey)} />}
    </li>
  );
  return (
    <div className="space-y-3">
      <h1 className="page-title">{nav('work')}</h1>
      <LinkTabs label={nav('work')} tabs={TABS.map((item) => ({ href: `/work?tab=${item}`, label: t(`tabs.${item}`), active: item === tab }))} />
      {tab === 'plan' && (
        <LinkTabs
          label={t('filter')}
          tabs={[
            { href: '/work?tab=plan', label: t('all'), active: !state },
            ...STATES.map((item) => ({ href: `/work?tab=plan&state=${item.toLowerCase()}`, label: t(`state.${item}`), active: item === state })),
          ]}
        />
      )}
      {tab !== 'plan' && <p className="text-muted">{t(`${tab}Text`)}</p>}
      {(tab === 'plan' || tab === 'portfolio') &&
        (items.length ? (
          <ul className="card divide-border divide-y py-2!">{items.map((item) => row(item, tab === 'portfolio'))}</ul>
        ) : (
          <Empty text={t('empty')} art="no-homework" />
        ))}
      {tab === 'files' &&
        (files.length ? (
          <ul className="card divide-border divide-y py-2!">
            {files.map((item) => (
              <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="font-semibold break-all">{item.fileName ?? titleOf(item, locale)}</p>
                  <p className="text-muted text-sm">{titleOf(item.lesson, locale)}</p>
                </div>
                <a href={fileUrl(item.fileKey!)} target="_blank" rel="noopener" className="btn btn-secondary">
                  {t('open')}
                </a>
              </li>
            ))}
          </ul>
        ) : (
          <Empty text={t('empty')} art="no-homework" />
        ))}
      {tab === 'drive' &&
        (voices.length + replies.length ? (
          <ul className="card divide-border divide-y py-2!">
            {voices.map((voice) => (
              <li key={voice.id} className="space-y-2 py-3">
                <p className="font-semibold">{titleOf(voice.task, locale)}</p>
                <p className="text-muted text-sm">
                  {formatShortDate(voice.createdAt)}. {t('keepsUntil', { date: formatShortDate(voice.expiresAt) })}
                </p>
                {voice.fileKey && <AudioPlayer src={fileUrl(voice.fileKey)} />}
              </li>
            ))}
            {replies.map((item) => (
              <li key={`reply-${item.id}`} className="space-y-2 py-3">
                <p className="font-semibold">
                  {upload('reply')}: {titleOf(item, locale)}
                </p>
                <AudioPlayer src={mediaUrl(item.audioKey)!} />
              </li>
            ))}
          </ul>
        ) : (
          <Empty text={t('empty')} art="no-homework" />
        ))}
    </div>
  );
}
