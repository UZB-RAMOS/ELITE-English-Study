'use client';
import type { Locale } from '@voyage/shared';
import { Bug, CalendarCheck, Crown, Files, Settings, UserRound } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useState, type ReactNode } from 'react';
import { BugReport } from '@/components/features/bug-report';
import { LogoutButton } from '@/components/features/logout-button';
import { Dialog } from '@/components/ui/dialog';
import { LanguageChoice } from './language-choice';
import { ThemePicker, type Appearance } from './theme-picker';

interface Props {
  name: string;
  detail?: string;
  student: boolean;
  premium?: string;
  locale: Locale;
  avatar: ReactNode;
  appearance: Appearance;
}

export function AccountMenu({ name, detail, student, premium, locale, avatar, appearance }: Props) {
  const t = useTranslations();
  const [open, setOpen] = useState(false);
  const links = [
    ...(student
      ? [
          { href: '/profile', label: t('nav.profile'), icon: UserRound },
          { href: '/work', label: t('nav.work'), icon: Files },
          { href: '/attendance', label: t('attendance.title'), icon: CalendarCheck },
        ]
      : []),
    { href: '/settings', label: t('settings.title'), icon: Settings },
  ];
  const row = 'hover:bg-surface-2 rounded-control flex min-h-11 w-full items-center gap-3 px-3 text-left font-medium';
  return (
    <Dialog
      title={name}
      description={detail}
      variant="panel"
      open={open}
      onOpenChange={setOpen}
      trigger={
        <button type="button" aria-label={t('common.account')} className="rounded-control size-11 shrink-0 overflow-hidden">
          {avatar}
        </button>
      }
    >
      <div className="space-y-5">
        <ul>
          {links.map(({ href, label, icon: Icon }) => (
            <li key={href}>
              <Link href={href} onClick={() => setOpen(false)} className={row}>
                <Icon className="size-5" aria-hidden="true" />
                {label}
              </Link>
            </li>
          ))}
          {premium && (
            <li className="xl:hidden">
              <Link href="/payments?tab=premium" onClick={() => setOpen(false)} className={row}>
                <Crown className="text-coin size-5" aria-hidden="true" />
                {premium}
              </Link>
            </li>
          )}
          <li>
            <BugReport
              trigger={
                <button type="button" className={row}>
                  <Bug className="size-5" aria-hidden="true" />
                  {t('bug.title')}
                </button>
              }
            />
          </li>
        </ul>
        <LanguageChoice current={locale} />
        <div className="lg:hidden">
          <ThemePicker {...appearance} />
        </div>
        <LogoutButton />
      </div>
    </Dialog>
  );
}
