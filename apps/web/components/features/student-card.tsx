import { getMetrics, getStickers, syncAchievements } from '@voyage/db';
import { formatNumber, STYLE_ITEMS, titleOf } from '@voyage/shared';
import Image from 'next/image';
import { getLocale, getTranslations } from 'next-intl/server';
import { db } from '@/lib/db';
import type { AchievementName } from '@/lib/message-keys';

const STATS = ['lessons', 'wordsLearned', 'listening', 'speaking', 'writing', 'streakBest', 'battleWins', 'bestWpm'] as const;

export async function Statistics({ userId }: { userId: string }) {
  const [t, metrics] = await Promise.all([getTranslations('profile'), getMetrics(db(), userId)]);
  return (
    <section className="card space-y-3">
      <h2 className="text-lg font-bold">{t('stats')}</h2>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-4">
        {STATS.map((key) => (
          <div key={key} className="flex flex-col-reverse justify-end">
            <dt className="text-muted text-sm">{t(`stat.${key}`)}</dt>
            <dd className="text-2xl font-bold tabular-nums">{formatNumber(Math.round(metrics[key]))}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

/** The badges of the student card: every badge has its place, a grey one shows how far it still is. Visitors see only earned ones. */
export async function Badges({ userId, own }: { userId: string; own: boolean }) {
  const [t, names, locale, all, bought] = await Promise.all([
    getTranslations('profile'),
    getTranslations('achievements'),
    getLocale(),
    syncAchievements(db(), userId),
    getStickers(db(), userId),
  ]);
  const done = all.filter((item) => item.done);
  const shown = own ? all : done;
  const extra = STYLE_ITEMS.filter((item) => bought.includes(item.sku));
  return (
    <section className="card space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-bold">{t('badges')}</h2>
        <p className="text-muted tabular-nums">{t('badgesCount', { done: done.length, total: all.length })}</p>
      </div>
      {shown.length === 0 && <p className="text-muted">{t('noBadges')}</p>}
      <ul className="grid grid-cols-3 gap-x-3 gap-y-4 sm:grid-cols-4 xl:grid-cols-6">
        {shown.map((item, index) => (
          <li key={item.key} className="space-y-1 text-center">
            <Image
              src={`/badges/badge-${item.key}.webp`}
              alt=""
              width={128}
              height={128}
              loading="lazy"
              className={`mx-auto size-20 object-contain sm:size-24 ${item.done ? (index % 2 ? 'rotate-3' : '-rotate-3') : 'opacity-35 grayscale'}`}
            />
            <p className="text-sm font-medium text-balance">{names(item.key as AchievementName)}</p>
            {!item.done && (
              <p className="text-muted text-xs tabular-nums">
                {t('badgeLeft', { value: formatNumber(Math.floor(item.value)), target: formatNumber(item.target) })}
              </p>
            )}
          </li>
        ))}
      </ul>
      {extra.length > 0 && (
        <div className="space-y-2">
          <h3 className="font-semibold">{t('bought')}</h3>
          <ul className="flex flex-wrap gap-4">
            {extra.map((item) => (
              <li key={item.sku} className="text-center text-sm">
                <Image src={`/shop/${item.sku}.webp`} alt="" width={96} height={96} loading="lazy" className="mx-auto size-20 object-contain" />
                {titleOf(item, locale)}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
