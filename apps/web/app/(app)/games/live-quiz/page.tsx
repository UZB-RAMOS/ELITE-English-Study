import { isStaff } from '@voyage/db';
import { pick } from '@voyage/shared';
import { ArrowLeft } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { LiveQuiz } from '@/components/features/games/live-quiz';
import { Empty } from '@/components/ui/empty';
import { db } from '@/lib/db';
import { env } from '@/lib/env';
import { requireFeature } from '@/lib/features';
import { requireUser } from '@/lib/session';

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getTranslations('games'))('name.live-quiz') });

/** Led by a teacher in class, so the lesson does not close it. */
export default async function LiveQuizPage({ searchParams }: PageProps<'/games/live-quiz'>) {
  const [user, query, t, locale] = [await requireUser(), await searchParams, await getTranslations('games'), await getLocale()];
  await requireFeature('games');
  const staff = isStaff(user.role);
  const decks = staff
    ? await db().deck.findMany({ where: { active: true, words: { some: { active: true } } }, orderBy: [{ level: 'asc' }, { createdAt: 'asc' }] })
    : [];
  const { REALTIME_URL: url } = env();
  const join = typeof query.join === 'string' && /^[2-9A-HJ-NP-Z]{5}$/i.test(query.join) ? query.join.toUpperCase() : null;
  return (
    <div className="space-y-3">
      <Link href={staff ? '/admin' : '/games'} className="text-accent inline-flex min-h-11 items-center gap-1 font-medium">
        <ArrowLeft className="size-4" aria-hidden="true" />
        {t(staff ? 'toPanel' : 'allGames')}
      </Link>
      <h1 className="page-title">{t('name.live-quiz')}</h1>
      <p className="max-w-prose">{t(staff ? 'staffHint' : 'rule.live-quiz')}</p>
      {url ? (
        <LiveQuiz
          url={url}
          me={user.id}
          host={staff}
          join={join}
          decks={decks.map((deck) => ({ id: deck.id, title: `${deck.level}: ${pick(deck, 'title', locale)}` }))}
        />
      ) : (
        <Empty text={t('notConnected')} />
      )}
    </div>
  );
}
