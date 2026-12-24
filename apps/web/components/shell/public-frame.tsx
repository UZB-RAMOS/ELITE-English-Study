import { BRAND, pick } from '@voyage/shared';
import Image from 'next/image';
import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { Brand } from '@/components/brand';
import { ModelView } from '@/components/three/model';
import { LinkPulse } from '@/components/ui/link-pulse';
import { getBlock } from '@/lib/blocks';
import { ContactLink } from '@/components/ui/contact-link';
import { LanguageLinks } from './language-links';
import { PublicDock } from './public-dock';

const EMBLEM = '/brand/emblem.webp';

/**
 * Header and footer of the pages that need no account. `wide` gives the page the whole bento grid. A phone gets a short header and the menu
 * under the thumb; the links of the header then stand in the footer.
 */
export async function PublicFrame({ children, wide = false }: { children: React.ReactNode; wide?: boolean }) {
  const [t, nav, locale, contact] = await Promise.all([getTranslations('landing'), getTranslations('nav'), getLocale(), getBlock('school-contact')]);
  const link = 'hover:underline underline-offset-4 inline-flex min-h-11 items-center font-medium';
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[104rem] flex-col gap-3 p-3 max-md:pb-28">
      <header className="tile flex flex-wrap items-center gap-x-8 px-4! py-2.5!">
        <Link href="/" className="inline-flex min-h-11 items-center">
          <Brand />
        </Link>
        <nav aria-label={t('pages')} className="flex gap-6 max-md:hidden">
          <Link href="/events" className={link}>
            <LinkPulse>{nav('events')}</LinkPulse>
          </Link>
          <Link href="/contests" className={link}>
            <LinkPulse>{nav('contests')}</LinkPulse>
          </Link>
          <Link href="/help" className={link}>
            <LinkPulse>{t('help')}</LinkPulse>
          </Link>
        </nav>
        <div className="ml-auto flex items-center gap-5">
          <div className="text-muted">
            <LanguageLinks current={locale} label={t('language')} short />
          </div>
          <Link href="/login" className="btn btn-primary max-md:hidden">
            {t('signIn')}
          </Link>
        </div>
      </header>
      <main className={`flex flex-1 flex-col ${wide ? 'gap-3' : 'mx-auto w-full max-w-6xl px-1 py-6 sm:px-4 lg:py-10'}`}>{children}</main>
      <footer className="tile poster-ink space-y-8">
        <div className="flex flex-wrap items-start justify-between gap-x-10 gap-y-4">
          <div className="max-w-sm space-y-4">
            {contact && <p>{pick(contact, 'body', locale)}</p>}
            <ContactLink draft={t('draft')} className="btn btn-poster">
              @{BRAND.telegram}
            </ContactLink>
          </div>
          <ul className="flex flex-wrap gap-x-6">
            {(['events', 'contests'] as const).map((page) => (
              <li key={page} className="md:hidden">
                <Link href={`/${page}`} className={link}>
                  {nav(page)}
                </Link>
              </li>
            ))}
            {(['help', 'contact', 'privacy', 'terms'] as const).map((page) => (
              <li key={page}>
                <Link href={`/${page}`} className={link}>
                  {t(page)}
                </Link>
              </li>
            ))}
          </ul>
          <p>
            © {new Date().getFullYear()} {BRAND.name}
          </p>
        </div>
        <div className={wide ? 'grid items-center gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-12 lg:pr-9' : 'flex flex-wrap items-center gap-6'}>
          {wide ? (
            <ModelView scene="emblem" label={t('emblem')} picture={EMBLEM} zoom={1.02} className="relative h-[22rem] sm:h-[28rem] lg:h-[34rem]" />
          ) : (
            <Image src={EMBLEM} alt="" width={160} height={160} className="size-32 sm:size-40" />
          )}
          {/* eslint-disable-next-line @next/next/no-img-element -- a vector picture gains nothing from the image service */}
          <img
            src="/brand/logo-words.svg"
            alt=""
            width={326}
            height={110}
            loading="lazy"
            className={wide ? 'h-auto w-full max-w-4xl' : 'h-auto w-64 sm:w-80'}
          />
        </div>
      </footer>
      <PublicDock />
    </div>
  );
}
