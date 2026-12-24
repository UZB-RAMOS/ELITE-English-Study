import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { TextPage } from '@/components/ui/text-page';
import { publicPage } from '@/lib/seo';

export const generateMetadata = async (): Promise<Metadata> =>
  publicPage({ path: '/privacy', title: (await getTranslations('landing'))('privacy'), description: (await getTranslations('seo'))('privacy'), image: 'help' });
export default async function PrivacyPage() {
  const [t, help] = [await getTranslations('landing'), await getTranslations('help')];
  return <TextPage block="legal-privacy" title={t('privacy')} missing={help('noText')} />;
}
