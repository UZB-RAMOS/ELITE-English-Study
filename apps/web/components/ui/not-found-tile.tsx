import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { ModelView } from '@/components/three/model';

/**
 * Says that the address is wrong, next to the open book.
 *
 * Pages under app/(app) return it instead of calling notFound(). Those pages are streamed behind loading.tsx, so their status is sent already,
 * and an error thrown after a query meets a fault of React 19: when the reader's connection is busy, the half-sent part is written once more
 * and the answer never ends ("already flushed boundaries should not be flushed again"). ESLint keeps notFound() out of that folder.
 */
export async function NotFoundTile() {
  const [t, landing] = await Promise.all([getTranslations('common'), getTranslations('landing')]);
  return (
    <div className="tile poster-bronze flex min-h-[36rem] w-full flex-1 flex-col justify-between gap-6 lg:p-9">
      <h1 className="display-2 pointer-events-none max-w-[6em]">{t('notFound')}</h1>
      <ModelView
        scene="book"
        words={['OOPS', '404', 'SORRY']}
        label={landing('book')}
        picture="/brand/book-oops.webp"
        className="relative -mx-4 h-80 sm:absolute! sm:inset-y-0 sm:right-0 sm:-z-10 sm:mx-0 sm:h-auto sm:w-3/5"
      />
      <div className="max-w-xs space-y-4">
        <p className="text-lg font-medium">{t('notFoundText')}</p>
        <Link href="/" className="btn btn-poster">
          {t('home')}
        </Link>
      </div>
    </div>
  );
}
