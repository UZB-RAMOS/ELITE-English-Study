'use client';
import { GraduationCap, House, LogIn, Send } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Duo } from '@/components/ui/duo';
import { contactUrl } from '@/lib/contact';

/** The menu of the public pages on a phone, under the thumb: home, the mini-lesson, Telegram and the sign-in. */
export function PublicDock() {
  const t = useTranslations('landing');
  const path = usePathname();
  const tab =
    'aria-[current=page]:bg-primary-contrast aria-[current=page]:text-primary rounded-control flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 px-0.5 text-xs font-medium';
  return (
    <nav
      aria-label={t('menu')}
      className="bg-primary text-primary-contrast rounded-card fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-30 flex p-1.5 md:hidden"
    >
      <Link href="/" aria-current={path === '/' ? 'page' : undefined} className={tab}>
        <Duo icon={House} className="size-6" />
        {t('home')}
      </Link>
      <Link href="/#try" className={tab}>
        <Duo icon={GraduationCap} className="size-6" />
        {t('mini')}
      </Link>
      <a href={contactUrl(t('draft'))} target="_blank" rel="noopener noreferrer" className={tab}>
        <Duo icon={Send} className="size-6" />
        Telegram
      </a>
      <Link href="/login" className={tab}>
        <LogIn className="size-6" aria-hidden="true" />
        {t('signIn')}
      </Link>
    </nav>
  );
}
