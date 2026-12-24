import { getBalances, getLoadouts, getPremium, getThemes, isStaff } from '@voyage/db';
import { CEFR_NAMES, dayKey, dayNumber, formatShortDate } from '@voyage/shared';
import { Crown } from 'lucide-react';
import { cookies } from 'next/headers';
import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { PeopleSearch, StaffBottomNav, StaffSidebar, type StaffNavProps } from '@/components/admin/nav';
import { Brand } from '@/components/brand';
import { Assistant } from '@/components/features/assistant';
import { Notifications } from '@/components/features/notifications';
import { PasswordForm } from '@/components/features/password-form';
import { StreakChip } from '@/components/features/streak-chip';
import { WalletChips } from '@/components/features/wallet-chips';
import { Avatar } from '@/components/hero/hero';
import { getMenu } from '@/lib/admin/menu';
import { db } from '@/lib/db';
import { env } from '@/lib/env';
import { features } from '@/lib/features';
import { readMode, readTheme } from '@/lib/preferences';
import type { SessionUser } from '@/lib/session';
import { AccountMenu } from './account-menu';
import { BottomNav, SectionTitle, Sidebar, type NavProps } from './nav';
import { OfflineBanner } from './offline-banner';
import { Providers } from './providers';
import { AppearanceButton } from './theme-picker';

export async function AppShell({ user, children }: { user: SessionUser; children: React.ReactNode }) {
  // A password issued by staff is temporary: nothing else opens until the student chooses their own.
  if (user.mustChangePassword)
    return (
      <main className="mx-auto max-w-lg px-4 py-10">
        <PasswordForm forced />
      </main>
    );
  const student = user.role === 'STUDENT';
  const staff = isStaff(user.role);
  const [t, locale, theme, mode, jar, balances, themes, unread, loadouts, streak, premium, flags, menu] = await Promise.all([
    getTranslations(),
    getLocale(),
    readTheme(),
    readMode(),
    cookies(),
    getBalances(db(), user.id),
    getThemes(db(), user.id),
    db().notification.count({ where: { userId: user.id, readAt: null } }),
    getLoadouts(db(), [user.id]),
    db().streakState.findUnique({ where: { userId: user.id } }),
    getPremium(db(), user.id),
    features(),
    staff ? getMenu(user) : [],
  ]);
  const fresh = streak?.lastDay && dayNumber(dayKey(new Date())) - dayNumber(streak.lastDay) <= 1;
  const premiumText = premium?.active ? t('premium.active', { date: formatShortDate(premium.until) }) : t('premium.off');
  const folded = jar.get('rail')?.value === '1';
  const off = Object.entries(flags).flatMap(([key, on]) => (on ? [] : [key]));
  const nav: NavProps = { audience: student ? 'student' : 'parent', off, premium: Boolean(premium?.active) };
  const desk = staff && user.role !== 'TEACHER';
  const staffNav: StaffNavProps = { menu, desk, off };
  const brand = <Brand nameClass={folded ? 'sr-only' : 'max-lg:sr-only'} />;
  return (
    <Providers>
      <a
        href="#content"
        className="bg-primary text-primary-contrast rounded-control fixed top-2 left-2 z-50 -translate-y-20 px-4 py-3 font-semibold focus:translate-y-0"
      >
        {t('common.skip')}
      </a>
      <div className="mx-auto flex min-h-dvh max-w-[120rem] gap-3 px-3">
        {staff ? <StaffSidebar {...staffNav} brand={brand} folded={folded} /> : <Sidebar {...nav} brand={brand} folded={folded} />}
        <div className="flex min-w-0 flex-1 flex-col">
          <OfflineBanner />
          <div className="bg-bg sticky top-0 z-20 py-3">
            <header className="card flex min-h-16 items-center justify-end gap-1.5 px-3! py-2! sm:gap-2 sm:px-4!">
              <div className="mr-auto md:hidden">
                <Brand nameClass="sr-only" />
              </div>
              {desk ? (
                <PeopleSearch />
              ) : staff ? (
                <p className="font-display mr-auto truncate text-lg font-bold max-md:hidden">{t('admin.title')}</p>
              ) : (
                <SectionTitle {...nav} />
              )}
              {env().SAMPLE_DATA && <p className="text-muted px-2 text-sm font-medium whitespace-nowrap max-lg:hidden">{t('common.sampleData')}</p>}
              {student && (
                <>
                  <StreakChip count={fresh ? streak.count : 0} best={streak?.best ?? 0} shields={streak?.shields ?? 0} />
                  <WalletChips balances={balances} />
                  <Link
                    href="/payments?tab=premium"
                    title={premiumText}
                    aria-label={`${t('premium.chip')}. ${premiumText}`}
                    className={`rounded-control inline-flex min-h-11 items-center gap-1.5 px-3 font-bold max-xl:hidden ${premium?.active ? 'bg-coin/20 text-text' : 'bg-surface-2 text-muted'}`}
                  >
                    <Crown className={`size-4 ${premium?.active ? 'text-coin' : ''}`} aria-hidden="true" />
                    {t('premium.chip')}
                  </Link>
                </>
              )}
              <div className="max-lg:hidden">
                <AppearanceButton theme={theme} mode={mode} owned={themes} />
              </div>
              <Notifications unread={unread} />
              <AccountMenu
                name={`${user.name} ${user.surname}`}
                detail={user.cefr ? CEFR_NAMES[user.cefr] : undefined}
                student={student}
                premium={student ? premiumText : undefined}
                locale={locale}
                avatar={<Avatar loadout={loadouts.get(user.id)!} className="size-11" />}
                appearance={{ theme, mode, owned: themes }}
              />
            </header>
          </div>
          <main id="content" tabIndex={-1} className="w-full flex-1 pb-40 outline-none md:pb-24">
            {children}
          </main>
        </div>
        {student && flags.tutor && <Assistant />}
        {staff ? <StaffBottomNav {...staffNav} /> : <BottomNav {...nav} />}
      </div>
    </Providers>
  );
}
