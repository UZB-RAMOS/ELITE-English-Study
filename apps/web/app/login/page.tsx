import { DEMO } from '@voyage/shared/demo';
import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import { Brand } from '@/components/brand';
import { LoginForm } from '@/components/features/login-form';
import { ContactLink } from '@/components/ui/contact-link';
import { LanguageLinks } from '@/components/shell/language-links';
import { ModelView } from '@/components/three/model';
import { env } from '@/lib/env';
import { currentUser, homeOf } from '@/lib/session';
import { botUrl, telegramReady } from '@/lib/telegram';

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getTranslations('login'))('title') });

const sample = (login: string) => ({ login, password: DEMO.password });
/** The sample school is opened to be shown, so a choice of the role also fills its account in. A real school never sends these. */
const samples = () => {
  const { STUDENT, PARENT, TEACHER, BRANCH_ADMIN, SUPER_ADMIN } = DEMO.logins;
  return {
    STUDENT: sample(STUDENT),
    PARENT: sample(PARENT),
    TEACHER: sample(TEACHER),
    BRANCH_ADMIN: sample(BRANCH_ADMIN),
    SUPER_ADMIN: sample(SUPER_ADMIN),
  };
};

export default async function LoginPage({ searchParams }: PageProps<'/login'>) {
  const user = await currentUser();
  if (user) redirect(homeOf(user.role));
  const [t, tg, errors, common, landing, locale] = [
    await getTranslations('login'),
    await getTranslations('telegram'),
    await getTranslations('errors'),
    await getTranslations('common'),
    await getTranslations('landing'),
    await getLocale(),
  ];
  // A laptop shows the model beside the form. A tablet and a phone show it above, and a very low screen keeps the room for the form.
  return (
    <main className="grid min-h-dvh grid-cols-[minmax(0,1fr)] max-lg:grid-rows-[auto_1fr] gap-3 p-3 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
      <div className="tile poster-umber flex flex-col justify-between gap-4 max-lg:min-h-[23svh] md:max-lg:min-h-[36svh] lg:p-9 max-lg:[@media(max-height:42rem)]:hidden">
        <p className="display-2 pointer-events-none max-w-[9em] max-md:hidden md:max-lg:max-w-[5em]">{t('welcome')}</p>
        <ModelView
          scene="book"
          words={['HELLO', 'WELCOME', 'ENGLISH']}
          label={landing('book')}
          picture="/brand/book.webp"
          first
          className="absolute! inset-x-0 top-0 bottom-0 -z-10 md:max-lg:left-1/3 lg:top-24 lg:bottom-28"
        />
        <p className="pointer-events-none max-w-xs text-lg font-medium max-md:hidden">{t('welcomeText')}</p>
      </div>
      <div className="tile grid place-items-center py-8!">
        <div className="w-full max-w-md space-y-6">
          <Link href="/" className="inline-flex min-h-11 items-center">
            <Brand />
          </Link>
          <h1 className="page-title">{t('title')}</h1>
          {(await searchParams).expired && (
            <p role="status" className="text-warning font-medium">
              {errors('UNAUTHENTICATED')}
            </p>
          )}
          {env().SAMPLE_DATA && <p className="text-muted font-medium">{t('sample')}</p>}
          <LoginForm samples={env().SAMPLE_DATA ? samples() : undefined} />
          {telegramReady() && (
            <div className="space-y-1">
              <a href={botUrl('login')} target="_blank" rel="noopener noreferrer" className="btn btn-secondary w-full">
                {tg('loginButton')}
              </a>
              <p className="text-muted text-sm">{tg('loginHint')}</p>
            </div>
          )}
          <details className="text-muted text-sm">
            <summary className="text-text min-h-11 cursor-pointer content-center font-medium">{t('forgot')}</summary>
            <p>{t('forgotHelp')}</p>
          </details>
          <ContactLink draft={landing('draft')} className="text-accent inline-flex min-h-11 items-center gap-2 font-medium">
            {landing('telegram')}
          </ContactLink>
          <div className="text-muted text-sm">
            <LanguageLinks current={locale} label={common('language')} />
          </div>
        </div>
      </div>
    </main>
  );
}
