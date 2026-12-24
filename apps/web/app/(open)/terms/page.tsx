import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { TextPage } from '@/components/ui/text-page';
import { publicPage } from '@/lib/seo';

export const generateMetadata = async (): Promise<Metadata> =>
  publicPage({ path: '/terms', title: (await getTranslations('landing'))('terms'), description: (await getTranslations('seo'))('terms'), image: 'help' });
export default async function TermsPage() {
  const [t, help] = [await getTranslations('landing'), await getTranslations('help')];
  return <TextPage block="legal-terms" title={t('terms')} missing={help('noText')} />;
}
