import { createHash } from 'node:crypto';
import { dayKey, dayNumber, pick } from '@voyage/shared';
import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { getLocale, getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { ChannelCard } from '@/components/features/channel-card';
import { DailyTip, type TipNumber } from '@/components/features/daily-tip';
import { TelegramBanner } from '@/components/features/telegram-link';
import { TrioCard } from '@/components/features/trio-card';
import { ClassBanner, CurrentLesson, DueCard, ExtraClassCard, GroupCard, MapCard, PremiumPromo, SeasonCard, Survey, WordsCard } from '@/components/home/cards';
import { SectionMap } from '@/components/home/section-map';
import { NewsBanner } from '@/components/home/news-banner';
import { CardBoundary, CardSkeleton } from '@/components/ui/card-boundary';
import { getBlock } from '@/lib/blocks';
import { env } from '@/lib/env';
import { features } from '@/lib/features';
import { requireStudent } from '@/lib/session';
import { telegramReady } from '@/lib/telegram';

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getTranslations('home'))('title') });

export default async function DashboardPage() {
  const user = await requireStudent();
  const [t, locale, news, jar, flags] = await Promise.all([getTranslations('home'), getLocale(), getBlock('news'), cookies(), features()]);
  const text = news && pick(news, 'body', locale);
  const newsId = text ? createHash('sha256').update(text).digest('hex').slice(0, 12) : '';
  const today = dayKey(new Date());
  const card = (node: React.ReactNode, place: string, tall = false) => (
    <div className={`empty:hidden ${place}`}>
      <CardBoundary>
        <Suspense fallback={<CardSkeleton tall={tall} />}>{node}</Suspense>
      </CardBoundary>
    </div>
  );
  const id = user.id;
  return (
    <div className="space-y-3">
      <h1 className="page-title">{t('greeting', { name: user.name })}</h1>
      {text && jar.get('news')?.value !== newsId && <NewsBanner id={newsId} text={text} link={env().TELEGRAM_CHANNEL_URL ?? null} />}
      {telegramReady() && !user.telegramId && <TelegramBanner />}
      <CardBoundary>
        <Suspense fallback={null}>
          <Survey userId={id} />
        </Suspense>
      </CardBoundary>
      {/* Phone: one column under the thumb. Tablet: pairs of cells. Laptop: the exercise beside the lesson and the class. Large screen: everything for today in one view. */}
      <div className="bento md:grid-flow-dense md:grid-cols-6 lg:grid-cols-12">
        <CardBoundary>
          <Suspense
            fallback={
              <div className="md:col-span-6 lg:col-span-7 lg:row-span-2 2xl:col-span-6">
                <CardSkeleton tall />
              </div>
            }
          >
            <SectionMap userId={id} cefr={user.cefr} />
          </Suspense>
        </CardBoundary>
        {card(<CurrentLesson userId={id} />, 'md:col-span-3 lg:col-span-5 2xl:col-span-3')}
        {card(<ClassBanner userId={id} />, 'md:col-span-3 lg:col-span-5 2xl:col-span-3')}
        {card(<TrioCard userId={id} />, 'md:col-span-6 lg:col-span-7 2xl:col-span-6')}
        {card(<WordsCard userId={id} />, 'md:col-span-3 lg:col-span-5 2xl:col-span-6')}
        {card(<DueCard userId={id} />, 'md:col-span-3 lg:col-span-5 lg:max-2xl:row-span-2 2xl:col-span-6')}
        {card(<SeasonCard userId={id} />, flags.payments ? 'md:col-span-3 lg:col-span-4 2xl:col-span-3' : 'md:col-span-3 lg:col-span-7 2xl:col-span-6')}
        {flags.payments && card(<PremiumPromo userId={id} />, 'md:col-span-3')}
        {card(
          <GroupCard userId={id} />,
          `${flags.payments ? 'md:col-span-6' : 'md:col-span-3'} lg:col-span-7 ${user.mascot ? '2xl:col-span-6' : '2xl:col-span-12'}`,
        )}
        {card(<MapCard userId={id} />, 'md:col-span-6 lg:col-span-12', true)}
        {user.mascot && (
          <div className="md:col-span-6 lg:col-span-7 2xl:col-span-6">
            <DailyTip tip={String((dayNumber(today) % 7) + 1) as TipNumber} day={today} />
          </div>
        )}
        {card(<ExtraClassCard userId={id} />, user.mascot ? 'md:col-span-6 lg:col-span-5 2xl:col-span-12' : 'md:col-span-6 lg:col-span-12')}
      </div>
      <CardBoundary>
        <Suspense fallback={null}>
          <ChannelCard user={user} />
        </Suspense>
      </CardBoundary>
    </div>
  );
}
