import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { Brand } from '@/components/brand';
import { TelegramSignIn } from '@/components/features/telegram-sign-in';
import { telegramReady } from '@/lib/telegram';

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getTranslations('login'))('title'), referrer: 'no-referrer' });

/** Opened from the bot's message. The token is used only when the student presses the button. */
export default async function TelegramLoginPage() {
  if (!telegramReady()) notFound();
  const t = await getTranslations('telegram');
  return (
    <main className="grid min-h-dvh place-items-center px-4 py-8">
      <div className="card w-full max-w-md space-y-6">
        <Brand />
        <h1 className="page-title">{t('signInTitle')}</h1>
        <TelegramSignIn />
      </div>
    </main>
  );
}
