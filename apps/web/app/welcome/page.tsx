import { getThemes, listPractice, openPlacement } from '@voyage/db';
import { CEFR_NAMES, STEP_FOR_CEFR, economyConfig } from '@voyage/shared';
import type { Metadata } from 'next';
import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { Brand } from '@/components/brand';
import { LogoutButton } from '@/components/features/logout-button';
import { PasswordForm } from '@/components/features/password-form';
import { Placement } from '@/components/features/placement';
import { LanguageChoice } from '@/components/shell/language-choice';
import { Providers } from '@/components/shell/providers';
import { ThemePicker } from '@/components/shell/theme-picker';
import { Mascot } from '@/components/ui/mascot';
import { db } from '@/lib/db';
import { features } from '@/lib/features';
import { readMode, readTheme } from '@/lib/preferences';
import { requireUser } from '@/lib/session';

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getTranslations('welcome'))('title') });

/** The first visit: the placement test, then the level with the first step, then the look of the site. */
export default async function WelcomePage() {
  const user = await requireUser('STUDENT');
  const [t, steps, locale, theme, mode, owned] = await Promise.all([
    getTranslations('welcome'),
    getTranslations('steps'),
    getLocale(),
    readTheme(),
    readMode(),
    getThemes(db(), user.id),
  ]);
  const testing = user.placement === 'NEEDED';
  const view = testing && !user.mustChangePassword ? await openPlacement(db(), user.id, economyConfig) : null;
  const voice = !testing && (await features()).speaking ? (await listPractice(db(), user.id, 'SPEAKING'))[0] : undefined;
  return (
    <Providers>
      <main className="mx-auto max-w-2xl space-y-5 px-4 py-6">
        <div className="flex items-center justify-between gap-3">
          <Brand />
          <LogoutButton />
        </div>
        {user.mustChangePassword ? (
          <PasswordForm forced />
        ) : view ? (
          <Placement name={user.name} first={view} />
        ) : (
          <>
            <section className="card flex flex-wrap items-center gap-5">
              <Mascot pose="cheer" className="size-36" />
              <div className="min-w-0 flex-1 basis-56">
                <h1 className="page-title">{user.cefr ? t('result', { level: CEFR_NAMES[user.cefr] }) : t('skipped')}</h1>
                {user.cefr && <p className="text-lg">{t('resultText', { step: steps(`${STEP_FOR_CEFR[user.cefr] as 1}`) })}</p>}
              </div>
            </section>
            {voice && (
              <section className="card space-y-2">
                <h2 className="text-lg font-bold">{t('voice')}</h2>
                <p>{t('voiceText')}</p>
                <Link href={`/practice/speaking/${voice.slug}`} className="btn btn-secondary">
                  {t('voiceOpen')}
                </Link>
              </section>
            )}
            <section className="card space-y-4">
              <div>
                <h2 className="text-lg font-bold">{t('look')}</h2>
                <p className="text-muted">{t('lookText')}</p>
              </div>
              <ThemePicker theme={theme} mode={mode} owned={owned} />
              <LanguageChoice current={locale} />
            </section>
            <Link href="/dashboard" className="btn btn-sun w-full">
              {t('go')}
            </Link>
          </>
        )}
      </main>
    </Providers>
  );
}
