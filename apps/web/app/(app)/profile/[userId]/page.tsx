import { getLoadouts, isPremium } from '@voyage/db';
import { CEFR_NAMES } from '@voyage/shared';
import { Crown } from 'lucide-react';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { Badges, Statistics } from '@/components/features/student-card';
import { Hero } from '@/components/hero/hero';
import { NotFoundTile } from '@/components/ui/not-found-tile';
import type { StepNumber } from '@/lib/steps';
import { db } from '@/lib/db';
import { requireUser } from '@/lib/session';

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getTranslations('profile'))('title') });

/** What other students see: the chosen public name, the hero and, unless it is switched off, the results. */
export default async function ProfilePage({ params }: PageProps<'/profile/[userId]'>) {
  const [viewer, { userId }] = [await requireUser(), await params];
  if (viewer.id === userId) redirect('/profile');
  const user = await db().user.findFirst({
    where: { id: userId, active: true, role: 'STUDENT' },
    select: { publicName: true, publicProfile: true, bio: true, level: true, cefr: true },
  });
  if (!user) return <NotFoundTile />;
  const [t, steps, badge, loadouts, premium] = await Promise.all([
    getTranslations('profile'),
    getTranslations('steps'),
    getTranslations('premium'),
    getLoadouts(db(), [userId]),
    isPremium(db(), userId),
  ]);
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-3 lg:grid-cols-[20rem_minmax(0,1fr)]">
      <section className="tile poster-ink space-y-3 text-center">
        <Hero loadout={loadouts.get(userId)!} sizes="18rem" className="rounded-control mx-auto w-full max-w-72" />
        <h1 className="page-title">{user.publicName}</h1>
        {premium && (
          <p className="bg-surface-2 rounded-control mx-auto inline-flex items-center gap-2 px-3 py-1 font-semibold">
            <Crown className="text-coin size-5" aria-hidden="true" />
            {badge('chip')}
          </p>
        )}
        <p>
          {t('step')}: <strong>{steps(`${user.level as StepNumber}`)}</strong>
          {user.publicProfile && user.cefr && `, ${CEFR_NAMES[user.cefr]}`}
        </p>
        {user.publicProfile && <p className="text-muted text-balance empty:hidden">{user.bio}</p>}
      </section>
      <div className="space-y-3">
        {user.publicProfile ? (
          <>
            <Badges userId={userId} own={false} />
            <Statistics userId={userId} />
          </>
        ) : (
          <p className="card">{t('hidden')}</p>
        )}
      </div>
    </div>
  );
}
