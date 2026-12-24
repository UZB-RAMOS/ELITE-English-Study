import { economyConfig } from '@voyage/shared';
import type { Metadata } from 'next';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { JsonLd } from '@/components/json-ld';
import { Mascot } from '@/components/ui/mascot';
import { publicPage } from '@/lib/seo';

export const generateMetadata = async (): Promise<Metadata> =>
  publicPage({ path: '/help', title: (await getTranslations('landing'))('help'), description: (await getTranslations('seo'))('help'), image: 'help' });
const TOPICS = {
  start: ['login', 'password', 'language', 'install'],
  study: ['lessons', 'words', 'voice', 'late'],
  rewards: ['money', 'steps', 'streak', 'shop'],
  safety: ['people', 'data', 'payment'],
} as const;

export default async function HelpPage() {
  const [t, landing] = [await getTranslations('help'), await getTranslations('landing')];
  const numbers = {
    days: economyConfig.recordings.keepDays,
    seconds: economyConfig.recordings.maxSeconds,
    cards: economyConfig.srs.dailyCap,
  };
  const topics = Object.entries(TOPICS) as [keyof typeof TOPICS, (typeof TOPICS)[keyof typeof TOPICS]][];
  return (
    <div className="mx-auto w-full max-w-3xl space-y-8">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="page-title">{landing('help')}</h1>
          <p className="text-muted">{t('intro')}</p>
        </div>
        <Mascot pose="thinking" first className="size-28" />
      </div>
      <JsonLd
        data={[
          {
            '@type': 'FAQPage',
            mainEntity: topics.flatMap(([, items]) =>
              items.map((item) => ({
                '@type': 'Question',
                name: t(`${item}.q`),
                acceptedAnswer: { '@type': 'Answer', text: t(`${item}.a`, numbers) },
              })),
            ),
          },
        ]}
      />
      {topics.map(([topic, items]) => (
        <section key={topic} className="space-y-2">
          <h2 className="text-xl font-bold">{t(`topic.${topic}`)}</h2>
          <div className="card divide-border divide-y py-1!">
            {items.map((item) => (
              <details key={item}>
                <summary className="min-h-12 cursor-pointer content-center py-2 font-semibold">{t(`${item}.q`)}</summary>
                <p className="pb-4">{t(`${item}.a`, numbers)}</p>
              </details>
            ))}
          </div>
        </section>
      ))}
      <Link href="/contact" className="btn btn-secondary">
        {landing('contact')}
      </Link>
    </div>
  );
}
