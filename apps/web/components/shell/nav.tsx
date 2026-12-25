'use client';
import {
  Award,
  BookOpen,
  CalendarDays,
  CircleUserRound,
  CreditCard,
  Crown,
  Gamepad2,
  House,
  Keyboard,
  Menu,
  Newspaper,
  NotebookPen,
  PanelLeftClose,
  PanelLeftOpen,
  Store,
  Trophy,
  UsersRound,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState, type ReactNode } from 'react';
import { Dialog } from '@/components/ui/dialog';
import { Duo } from '@/components/ui/duo';
import type { NavKey } from '@/lib/message-keys';
import { LinkIcon, saveRail } from './nav-parts';

export type Audience = 'student' | 'parent';
export interface NavProps {
  audience: Audience;
  /** Sections that a super admin switched off. */
  off: string[];
  premium: boolean;
}
interface Item {
  key: NavKey;
  href: string;
  icon: LucideIcon;
  for: readonly Audience[];
  /** Other addresses that belong to this section. */
  also?: readonly string[];
  /** The first item of a group: lessons, play, the life of the school. */
  first?: true;
}
const STUDENT = ['student'] as const;
const EVERYONE = ['student', 'parent'] as const;
/** Lessons first, then play, then the school. Staff have a menu of their own in `components/admin/nav.tsx`. */
const ITEMS: Item[] = [
  { key: 'family', href: '/family', icon: UsersRound, for: ['parent'] },
  { key: 'dashboard', href: '/dashboard', icon: House, for: STUDENT },
  { key: 'courses', href: '/courses', icon: BookOpen, for: STUDENT, also: ['/lessons', '/work'] },
  { key: 'practice', href: '/practice', icon: NotebookPen, for: STUDENT },
  { key: 'games', href: '/games', icon: Gamepad2, for: STUDENT, first: true },
  { key: 'battle', href: '/battle', icon: Zap, for: STUDENT },
  { key: 'typing', href: '/typing', icon: Keyboard, for: STUDENT },
  { key: 'leaderboard', href: '/leaderboard', icon: Trophy, for: STUDENT },
  { key: 'shop', href: '/shop', icon: Store, for: STUDENT },
  { key: 'blog', href: '/blog', icon: Newspaper, for: STUDENT, first: true },
  { key: 'contests', href: '/contests', icon: Award, for: EVERYONE },
  { key: 'events', href: '/events', icon: CalendarDays, for: EVERYONE },
  { key: 'payments', href: '/payments', icon: CreditCard, for: STUDENT },
  { key: 'profile', href: '/profile', icon: CircleUserRound, for: STUDENT, also: ['/attendance', '/hero', '/settings', '/extra-class'] },
];
const MOBILE: Record<Audience, NavKey[]> = {
  student: ['dashboard', 'courses', 'practice', 'leaderboard', 'profile'],
  parent: ['family', 'events', 'contests'],
};
const SHORT = ['practice', 'courses', 'leaderboard'] as const;
const itemsFor = ({ audience, off }: NavProps) => ITEMS.filter((item) => item.for.includes(audience) && !off.includes(item.key));

const useActive = () => {
  const path = usePathname();
  return ({ href, also = [] }: Item) => [href, ...also].some((start) => path === start || path.startsWith(`${start}/`));
};

/** Current section name for the top bar. The page itself owns the `h1`. */
export function SectionTitle(props: NavProps) {
  const t = useTranslations('nav');
  const isActive = useActive();
  const item = itemsFor(props).find(isActive);
  return <p className="font-display mr-auto min-w-0 truncate text-lg font-bold max-md:hidden">{item && t(item.key)}</p>;
}

/** Icon rail on tablets, full sidebar from `lg`; the reader can fold it and the choice is remembered. */
export function Sidebar({ brand, folded, ...props }: NavProps & { brand: ReactNode; folded: boolean }) {
  const t = useTranslations();
  const isActive = useActive();
  const [rail, setRail] = useState(folded);
  const text = rail ? 'sr-only' : 'max-lg:sr-only';
  const row = `text-muted hover:bg-surface-2 hover:text-text aria-[current=page]:bg-primary aria-[current=page]:text-primary-contrast rounded-control flex min-h-11 w-full shrink-0 items-center gap-3 px-3 font-medium lg:min-h-10 ${rail ? 'justify-center' : 'max-lg:justify-center'}`;
  const fold = () => {
    setRail(!rail);
    saveRail(!rail);
  };
  return (
    <nav
      aria-label={t('common.menu')}
      className={`card sticky top-3 my-3 hidden h-[calc(100dvh-1.5rem)] w-20 shrink-0 flex-col gap-1 rail-scroll p-3! md:flex ${rail ? '' : 'lg:w-60'}`}
    >
      <div className={`mb-3 ${rail ? 'mx-auto' : 'max-lg:mx-auto'}`}>{brand}</div>
      {itemsFor(props).map((item) => (
        <Link
          key={item.key}
          href={item.href}
          title={t(`nav.${item.key}`)}
          aria-current={isActive(item) ? 'page' : undefined}
          className={`${row} ${item.first ? 'before:border-border relative mt-4 before:absolute before:inset-x-3 before:-top-2.5 before:border-t' : ''}`}
        >
          <LinkIcon icon={item.icon} className="size-6 shrink-0" />
          <span className={text}>{t(`nav.${item.key}`)}</span>
          {item.key === 'profile' && props.premium && (
            <span className={`ml-auto inline-flex ${rail ? 'hidden' : 'max-lg:hidden'}`}>
              <Duo icon={Crown} className="size-5" />
              <span className="sr-only">{t('premium.chip')}</span>
            </span>
          )}
        </Link>
      ))}
      <button type="button" aria-pressed={rail} onClick={fold} className={`${row} mt-auto max-lg:hidden`}>
        {rail ? <PanelLeftOpen className="size-6 shrink-0" aria-hidden="true" /> : <PanelLeftClose className="size-6 shrink-0" aria-hidden="true" />}
        <span className={text}>{t('nav.fold')}</span>
      </button>
    </nav>
  );
}

export function BottomNav(props: NavProps) {
  const t = useTranslations();
  const isActive = useActive();
  const [open, setOpen] = useState(false);
  const items = itemsFor(props);
  const main = MOBILE[props.audience].flatMap((key) => items.filter((item) => item.key === key));
  const rest = items.filter((item) => !main.includes(item));
  const label = (key: NavKey) => (SHORT.includes(key as (typeof SHORT)[number]) ? t(`nav.short.${key as (typeof SHORT)[number]}`) : t(`nav.${key}`));
  const tab =
    'aria-[current=page]:bg-primary-contrast aria-[current=page]:text-primary rounded-control flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 px-0.5 text-[0.6875rem] font-medium';
  return (
    <nav
      aria-label={t('common.menu')}
      className="bg-primary text-primary-contrast rounded-card fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-30 flex p-1.5 md:hidden"
    >
      {main.map((item) => (
        <Link key={item.key} href={item.href} aria-current={isActive(item) ? 'page' : undefined} className={tab}>
          <LinkIcon icon={item.icon} className="size-6" />
          <span className="max-w-full truncate">{label(item.key)}</span>
        </Link>
      ))}
      {rest.length > 0 && (
        <Dialog
          title={t('common.more')}
          open={open}
          onOpenChange={setOpen}
          trigger={
            <button type="button" className={tab}>
              <Menu className="size-6" aria-hidden="true" />
              {t('common.more')}
            </button>
          }
        >
          <ul className="grid grid-cols-2 gap-2">
            {rest.map((item) => (
              <li key={item.key}>
                <Link
                  href={item.href}
                  onClick={() => setOpen(false)}
                  aria-current={isActive(item) ? 'page' : undefined}
                  className="bg-surface-2 aria-[current=page]:bg-primary aria-[current=page]:text-primary-contrast rounded-control flex min-h-12 items-center gap-3 px-3 text-sm font-medium"
                >
                  <Duo icon={item.icon} className="size-6" />
                  {t(`nav.${item.key}`)}
                </Link>
              </li>
            ))}
          </ul>
        </Dialog>
      )}
    </nav>
  );
}
