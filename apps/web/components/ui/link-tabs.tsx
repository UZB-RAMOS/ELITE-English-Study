import Link from 'next/link';
import { LinkPulse } from './link-pulse';
import { ScrollToCurrent } from './scroll-to-current';

interface Tab {
  href: string;
  label: React.ReactNode;
  active: boolean;
}
/** Tabs that are real links, so every view has its own address and works with Back. */
export function LinkTabs({ label, tabs }: { label: string; tabs: Tab[] }) {
  return (
    <nav aria-label={label} className="-mx-3 overflow-x-auto px-3 sm:mx-0 sm:px-0">
      <ul className="bg-surface-2 rounded-control inline-flex gap-1 p-1">
        {tabs.map((tab) => (
          <li key={tab.href}>
            <Link
              href={tab.href}
              scroll={false}
              aria-current={tab.active ? 'page' : undefined}
              className="text-muted hover:text-text aria-[current=page]:bg-primary aria-[current=page]:text-primary-contrast rounded-control inline-flex min-h-11 items-center px-4 font-semibold whitespace-nowrap"
            >
              <LinkPulse>{tab.label}</LinkPulse>
            </Link>
          </li>
        ))}
      </ul>
      <ScrollToCurrent />
    </nav>
  );
}
