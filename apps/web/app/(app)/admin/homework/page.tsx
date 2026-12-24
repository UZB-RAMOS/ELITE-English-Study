import { formatShortDate, formatTime } from '@voyage/shared';
import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { ReviewForm } from '@/components/admin/review-form';
import { AdminPage } from '@/components/admin/shell';
import { AudioPlayer } from '@/components/practice/audio-player';
import { Empty } from '@/components/ui/empty';
import { LinkTabs } from '@/components/ui/link-tabs';
import { Markdown } from '@/components/ui/markdown';
import { countReviews, listReviews, REVIEW_KINDS } from '@/lib/admin/reviews';
import { requireUser, STAFF } from '@/lib/session';

export default async function ReviewPage({ searchParams }: PageProps<'/admin/homework'>) {
  const [user, query, t, locale] = [await requireUser(...STAFF), await searchParams, await getTranslations('admin'), await getLocale()];
  const kind = REVIEW_KINDS.find((item) => item === query.kind) ?? 'homework';
  const [counts, rows] = await Promise.all([countReviews(user), listReviews(user, kind, locale)]);
  return (
    <AdminPage title={t('screen.homework')}>
      <LinkTabs
        label={t('screen.homework')}
        tabs={REVIEW_KINDS.map((item) => ({
          href: `/admin/homework?kind=${item}`,
          label: t(`reviewKind.${item}`, { count: counts[item] }),
          active: item === kind,
        }))}
      />
      {rows.length === 0 && <Empty text={t('homeworkEmpty')} art="no-homework" />}
      <ul className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 xl:grid-cols-2">
        {rows.map((row) => (
          <li key={row.id} className="card space-y-4">
            <div>
              <h2 className="text-lg font-bold">
                <Link href={`/admin/students/${row.person.id}`} className="underline-offset-4 hover:underline">
                  {row.person.name}
                </Link>
              </h2>
              <p className="font-medium">{[row.place, row.title].filter(Boolean).join(': ')}</p>
              <p className="text-muted text-sm">
                {formatShortDate(row.at)} {formatTime(row.at)}
              </p>
            </div>
            {row.task && (
              <details>
                <summary className="min-h-11 cursor-pointer content-center text-sm font-medium">{t('task')}</summary>
                <Markdown text={row.task} />
              </details>
            )}
            {row.voice && <AudioPlayer src={row.voice} />}
            {row.auto && <p className="text-muted text-sm">{t(row.auto.demo ? 'autoDemo' : 'auto', { score: row.auto.value })}</p>}
            {row.text && kind === 'homework' && (
              <p className="bg-surface-2 rounded-control max-h-80 overflow-y-auto p-3 break-words whitespace-pre-wrap">{row.text}</p>
            )}
            {(row.link || row.file) && (
              <p className="flex flex-wrap gap-x-4">
                {row.link && (
                  <a
                    href={row.link}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                    className="text-accent inline-flex min-h-11 items-center font-medium break-all underline"
                  >
                    {row.link}
                  </a>
                )}
                {row.file && (
                  <a href={row.file.url} className="text-accent inline-flex min-h-11 items-center font-medium break-all underline">
                    {row.file.name || t('file')}
                  </a>
                )}
              </p>
            )}
            <ReviewForm key={row.id} kind={kind} id={row.id} text={row.text} />
          </li>
        ))}
      </ul>
    </AdminPage>
  );
}
