'use client';
import {
  AlarmClock,
  Award,
  Banknote,
  CalendarClock,
  CalendarDays,
  ChartPie,
  ChevronDown,
  CircleUserRound,
  ClipboardCheck,
  Coins,
  FileCheck,
  FilePenLine,
  FileUser,
  FolderDown,
  Gamepad2,
  GraduationCap,
  History,
  LayoutGrid,
  Megaphone,
  Menu,
  Monitor,
  Newspaper,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  ShieldCheck,
  ToggleRight,
  Trophy,
  UsersRound,
  type LucideIcon,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { LinkIcon, saveRail } from '@/components/shell/nav-parts';
import { Dialog } from '@/components/ui/dialog';
import { Duo } from '@/components/ui/duo';
import type { MenuGroup, Screen } from '@/lib/admin/menu';

const ICONS: Record<Screen, LucideIcon> = {
  timetable: CalendarClock,
  groups: UsersRound,
  attendance: ClipboardCheck,
  homework: FileCheck,
  'extra-classes': GraduationCap,
  events: CalendarDays,
  contests: Award,
  moderation: ShieldCheck,
  users: CircleUserRound,
  payments: Banknote,
  debts: AlarmClock,
  orders: Package,
  broadcast: Megaphone,
  analytics: ChartPie,
  data: FilePenLine,
  seasons: Trophy,
  economy: Coins,
  flags: ToggleRight,
  content: FolderDown,
  requests: FileUser,
  audit: History,
};
/** Parts of the site that staff use together with the students. */
const SITE = [
  { key: 'games', href: '/games/live-quiz', icon: Gamepad2 },
  { key: 'leaderboard', href: '/leaderboard', icon: Trophy },
  { key: 'blog', href: '/blog', icon: Newspaper },
  { key: 'contests', href: '/contests', icon: Award },
  { key: 'events', href: '/events', icon: CalendarDays },
] as const;

export interface StaffNavProps {
  menu: MenuGroup[];
  /** The front desk is for administrators, not for teachers. */
  desk: boolean;
  /** Sections of the site that a super admin switched off. */
  off: string[];
}
interface Entry {
  href: string;
  label: string;
  icon: LucideIcon;
  count?: number;
}
const useEntries = ({ menu, desk, off }: StaffNavProps) => {
  const t = useTranslations();
  const top: Entry[] = [
    { href: '/admin', label: t('admin.title'), icon: LayoutGrid },
    ...(desk ? [{ href: '/admin/desk', label: t('admin.desk.title'), icon: Monitor }] : []),
  ];
  const groups: { key: string; label: string; items: Entry[] }[] = [
    ...menu.map(({ section, items }) => ({
      key: section as string,
      label: t(`admin.section.${section}`),
      items: items.map(({ key, count }): Entry => ({ href: `/admin/${key}`, label: t(`admin.screen.${key}`), icon: ICONS[key], count })),
    })),
    {
      key: 'site',
      label: t('admin.section.site'),
      items: SITE.filter((item) => !off.includes(item.key)).map((item) => ({ href: item.href, label: t(`nav.${item.key}`), icon: item.icon })),
    },
  ];
  return { top, groups };
};
const useCurrent = () => {
  const path = usePathname();
  return ({ href }: Entry) => path === href || (href !== '/admin' && path.startsWith(`${href}/`));
};
const waitingIn = (items: Entry[]) => items.reduce((sum, item) => sum + (item.count ?? 0), 0);

function Count({ value, className = '' }: { value: number | undefined; className?: string }) {
  const t = useTranslations('admin');
  if (!value) return null;
  return (
    <span className={`bg-sun text-sun-contrast ml-auto rounded-full px-2 text-xs leading-5 font-bold tabular-nums ${className}`}>
      <span aria-hidden="true">{value}</span>
      <span className="sr-only">{t('waiting', { count: value })}</span>
    </span>
  );
}

/** All screens as icons on a tablet; groups that open and close from `lg`. The group of the current page is always open. */
export function StaffSidebar({ brand, folded, ...props }: StaffNavProps & { brand: ReactNode; folded: boolean }) {
  const t = useTranslations();
  const isCurrent = useCurrent();
  const { top, groups } = useEntries(props);
  const [rail, setRail] = useState(folded);
  const [open, setOpen] = useState<Record<string, boolean>>({ [props.desk ? 'school' : 'teaching']: true });
  const menu = useRef<HTMLElement>(null);
  const path = usePathname();
  // The menu scrolls inside itself: the current page must not stay below its edge.
  useEffect(() => {
    const current = menu.current?.querySelector<HTMLElement>('[aria-current=page]');
    if (!menu.current || !current) return;
    const [box, item] = [menu.current.getBoundingClientRect(), current.getBoundingClientRect()];
    if (item.bottom > box.bottom || item.top < box.top) menu.current.scrollTop += item.top - box.top - box.height / 2;
  }, [path]);
  const text = rail ? 'sr-only' : 'max-lg:sr-only';
  const row = `text-muted hover:bg-surface-2 hover:text-text aria-[current=page]:bg-primary aria-[current=page]:text-primary-contrast rounded-control relative flex min-h-11 w-full shrink-0 items-center gap-3 px-3 text-left font-medium lg:min-h-10 ${rail ? 'justify-center' : 'max-lg:justify-center'}`;
  const link = (entry: Entry) => (
    <Link key={entry.href} href={entry.href} title={entry.label} aria-current={isCurrent(entry) ? 'page' : undefined} className={row}>
      <LinkIcon icon={entry.icon} className="size-6 shrink-0" />
      <span className={`${text} min-w-0 leading-tight`}>{entry.label}</span>
      <Count value={entry.count} className={rail ? 'absolute top-0 right-0 px-1.5!' : 'max-lg:absolute max-lg:top-0 max-lg:right-0 max-lg:px-1.5!'} />
    </Link>
  );
  return (
    <nav
      ref={menu}
      aria-label={t('common.menu')}
      className={`card sticky top-3 my-3 hidden h-[calc(100dvh-1.5rem)] w-20 shrink-0 flex-col gap-0.5 rail-scroll p-3! md:flex ${rail ? '' : 'lg:w-64'}`}
    >
      <div className={`mb-3 ${rail ? 'mx-auto' : 'max-lg:mx-auto'}`}>{brand}</div>
      {top.map(link)}
      {groups.map(({ key, label, items }) => {
        const shown = Boolean(open[key]) || items.some(isCurrent);
        return (
          <div key={key} className="border-border mt-2 border-t pt-2">
            <button
              type="button"
              aria-expanded={shown}
              onClick={() => setOpen({ ...open, [key]: !shown })}
              className={`rounded-control hover:bg-surface-2 flex min-h-10 w-full items-center gap-2 px-3 text-sm font-semibold ${rail ? 'hidden' : 'max-lg:hidden'}`}
            >
              {label}
              {!shown && <Count value={waitingIn(items)} />}
              <ChevronDown
                className={`size-4 shrink-0 transition-transform ${shown ? 'rotate-180' : ''} ${!shown && waitingIn(items) ? '' : 'ml-auto'}`}
                aria-hidden="true"
              />
            </button>
            <div role="group" aria-label={label} className={`flex flex-col gap-0.5 ${shown || rail ? '' : 'lg:hidden'}`}>
              {items.map(link)}
            </div>
          </div>
        );
      })}
      <button
        type="button"
        aria-pressed={rail}
        onClick={() => {
          setRail(!rail);
          saveRail(!rail);
        }}
        className={`${row} mt-auto max-lg:hidden`}
      >
        {rail ? <PanelLeftOpen className="size-6 shrink-0" aria-hidden="true" /> : <PanelLeftClose className="size-6 shrink-0" aria-hidden="true" />}
        <span className={text}>{t('nav.fold')}</span>
      </button>
    </nav>
  );
}

/** Four places a hand reaches for most, and everything else in groups behind the last button. */
export function StaffBottomNav(props: StaffNavProps) {
  const t = useTranslations();
  const isCurrent = useCurrent();
  const { top, groups } = useEntries(props);
  const [open, setOpen] = useState(false);
  const main: Entry[] = [
    { ...top[0]!, label: t('admin.short.panel') },
    ...(props.desk ? [{ ...top[1]!, label: t('admin.short.desk') }] : []),
    { href: '/admin/timetable', label: t('admin.short.timetable'), icon: ICONS.timetable },
    ...(props.desk
      ? [{ href: '/admin/payments', label: t('admin.screen.payments'), icon: ICONS.payments }]
      : [
          { href: '/admin/attendance', label: t('admin.short.attendance'), icon: ICONS.attendance },
          { href: '/admin/homework', label: t('admin.short.homework'), icon: ICONS.homework },
        ]),
  ];
  const tab =
    'aria-[current=page]:bg-primary-contrast aria-[current=page]:text-primary rounded-control flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 px-0.5 text-[0.6875rem] font-medium';
  return (
    <nav
      aria-label={t('common.menu')}
      className="bg-primary text-primary-contrast rounded-card fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-30 flex p-1.5 md:hidden"
    >
      {main.map((item) => (
        <Link key={item.href} href={item.href} aria-current={isCurrent(item) ? 'page' : undefined} className={tab}>
          <LinkIcon icon={item.icon} className="size-6" />
          <span className="max-w-full truncate">{item.label}</span>
        </Link>
      ))}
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
        <div className="space-y-5">
          {groups.map(({ key, label, items }) => (
            <section key={key} className="space-y-2">
              <h3 className="text-muted text-sm font-semibold">{label}</h3>
              <ul className="grid grid-cols-2 gap-2">
                {items.map((item) => (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={() => setOpen(false)}
                      aria-current={isCurrent(item) ? 'page' : undefined}
                      className="bg-surface-2 aria-[current=page]:bg-primary aria-[current=page]:text-primary-contrast rounded-control flex h-full min-h-12 items-center gap-2.5 px-3 py-1.5 text-sm leading-tight font-medium"
                    >
                      <Duo icon={item.icon} className="size-6" />
                      <span className="min-w-0 break-words">{item.label}</span>
                      <Count value={item.count} />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </Dialog>
    </nav>
  );
}

/** The top bar of an administrator finds a person from every page. */
export function PeopleSearch() {
  const t = useTranslations('admin');
  // The desk has the same search in the middle of the page.
  if (usePathname() === '/admin/desk') return <p className="font-display mr-auto truncate text-lg font-bold max-md:hidden">{t('desk.title')}</p>;
  return (
    <form role="search" action="/admin/desk" className="mr-auto w-full max-w-md max-md:hidden">
      <label className="relative block">
        <span className="sr-only">{t('desk.search')}</span>
        <Search className="text-muted pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2" aria-hidden="true" />
        <input type="search" name="q" maxLength={60} placeholder={t('desk.search')} className="field pl-10!" />
      </label>
    </form>
  );
}
