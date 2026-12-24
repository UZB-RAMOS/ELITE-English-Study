import { pick, titleOf } from '@voyage/shared';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import { ContestAbout } from '@/components/features/contest/about';
import { ContestFrame, type ContestTab } from '@/components/features/contest/frame';
import { ContestGallery } from '@/components/features/contest/gallery';
import { ContestResults } from '@/components/features/contest/results';
import { ContestTeam } from '@/components/features/contest/team';
import { ContestWork } from '@/components/features/contest/work';
import { loadContest } from '@/lib/contest';
import { requireFeature } from '@/lib/features';
import { publicPage } from '@/lib/seo';

type Props = PageProps<'/contests/[slug]'>;
export const generateMetadata = async ({ params }: Props): Promise<Metadata> => {
  const [view, locale] = [await loadContest((await params).slug), await getLocale()];
  if (!view) return {};
  const { contest } = view;
  return publicPage({
    path: `/contests/${contest.slug}`,
    title: titleOf(contest, locale),
    description: pick(contest, 'description', locale),
    image: 'contest',
  });
};

export default async function ContestPage({ params, searchParams }: Props) {
  await requireFeature('contests');
  const [view, query, t] = [await loadContest((await params).slug), await searchParams, await getTranslations('contest')];
  if (!view) notFound();
  const { user, contest } = view;
  const student = user?.role === 'STUDENT';
  const tabs: ContestTab[] = [
    'about',
    ...(student && contest.maxTeam > 1 ? ['team' as const] : []),
    ...(student ? ['work' as const] : []),
    'gallery',
    'results',
  ];
  const tab = tabs.find((item) => item === query.tab) ?? 'about';
  return (
    <ContestFrame view={view} tabs={tabs} tab={tab}>
      <h2 className="sr-only">{t(`tab.${tab}`)}</h2>
      {tab === 'about' && <ContestAbout view={view} />}
      {tab === 'team' && <ContestTeam view={view} />}
      {tab === 'work' && <ContestWork view={view} />}
      {tab === 'gallery' && <ContestGallery view={view} query={query} />}
      {tab === 'results' && <ContestResults view={view} />}
    </ContestFrame>
  );
}
