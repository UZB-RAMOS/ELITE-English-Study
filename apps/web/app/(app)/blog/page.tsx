import { postsLeft } from '@voyage/db';
import { BRAND, dayKey, economyConfig, LINK_HOSTS, pick, weekdayIndex } from '@voyage/shared';
import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import { Composer } from '@/components/features/composer';
import { Feed } from '@/components/features/feed';
import { LinkTabs } from '@/components/ui/link-tabs';
import { Mascot } from '@/components/ui/mascot';
import { getBlock } from '@/lib/blocks';
import { db } from '@/lib/db';
import { requireFeature } from '@/lib/features';
import { FEED_TABS, loadFeed } from '@/lib/feed';
import { homeOf, requireUser } from '@/lib/session';

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getTranslations('nav'))('blog') });
export default async function BlogPage({ searchParams }: PageProps<'/blog'>) {
  await requireFeature('blog');
  const [user, query, t, nav, locale, theme] = await Promise.all([
    requireUser(),
    searchParams,
    getTranslations('blog'),
    getTranslations('nav'),
    getLocale(),
    getBlock('blog-theme'),
  ]);
  if (user.role === 'PARENT') redirect(homeOf(user.role));
  const tab = FEED_TABS.find((item) => item === query.tab) ?? 'all';
  const now = new Date();
  const monday = new Date(Date.parse(`${dayKey(now)}T00:00:00+05:00`) - weekdayIndex(now) * 86_400_000);
  const [first, left, posts, likes] = await Promise.all([
    loadFeed(user, tab),
    postsLeft(db(), user.id, economyConfig),
    db().post.count({ where: { userId: user.id, state: 'VISIBLE', createdAt: { gte: monday } } }),
    db().like.count({ where: { post: { userId: user.id }, userId: { not: user.id }, createdAt: { gte: monday } } }),
  ]);
  return (
    <div className="grid max-w-6xl grid-cols-[minmax(0,1fr)] items-start gap-3 lg:grid-cols-[minmax(0,1fr)_18rem]">
      <div className="space-y-4">
        <h1 className="page-title">{nav('blog')}</h1>
        <Composer left={left} images={economyConfig.blog.imagesPerPost} hosts={LINK_HOSTS.join(', ')} theme={theme !== null} />
        <LinkTabs label={nav('blog')} tabs={FEED_TABS.map((item) => ({ href: `/blog?tab=${item}`, label: t(`tab.${item}`), active: item === tab }))} />
        <Feed key={tab} tab={tab} first={first} commentMax={economyConfig.blog.commentMax} brand={BRAND.name} />
      </div>
      <aside className="space-y-4 max-lg:order-first">
        {theme && (
          <section className="card flex items-center gap-3">
            <Mascot pose="thinking" className="size-20" />
            <div className="min-w-0">
              <h2 className="font-bold text-balance">{pick(theme, 'body', locale)}</h2>
              <Link href="/blog?tab=theme" className="text-accent inline-flex min-h-11 items-center font-medium">
                {t('themePosts')}
              </Link>
            </div>
          </section>
        )}
        <section className="card space-y-2 max-lg:hidden">
          <h2 className="font-bold">{t('week')}</h2>
          <p>{t('weekText', { posts, likes })}</p>
        </section>
      </aside>
    </div>
  );
}
