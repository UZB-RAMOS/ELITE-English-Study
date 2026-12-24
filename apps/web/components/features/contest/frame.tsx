import { CONTEST_PHASES, formatShortDate, titleOf } from '@voyage/shared';
import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { LinkTabs } from '@/components/ui/link-tabs';
import type { ContestView } from '@/lib/contest';

export type ContestTab = 'about' | 'team' | 'work' | 'gallery' | 'results';

/** Heading, the route of the contest from registration to results, and the views. */
export async function ContestFrame({ view, tabs, tab, children }: { view: ContestView; tabs: ContestTab[]; tab: ContestTab; children: React.ReactNode }) {
  const [t, locale] = [await getTranslations('contest'), await getLocale()];
  const { contest } = view;
  const now = CONTEST_PHASES.indexOf(contest.phase);
  return (
    <div className="space-y-3">
      <div>
        <Link href="/contests" className="text-accent inline-flex min-h-11 items-center gap-1 font-medium">
          <ArrowLeft className="size-4" aria-hidden="true" />
          {t('all')}
        </Link>
        <h1 className="page-title">{titleOf(contest, locale)}</h1>
        <p className="text-muted">
          {t(`kind.${contest.kind}`)}, {t('dates', { from: formatShortDate(contest.startsAt), to: formatShortDate(contest.endsAt) })}
        </p>
      </div>
      <section className="card space-y-4">
        <ol className="grid grid-cols-4">
          {CONTEST_PHASES.map((phase, index) => (
            <li
              key={phase}
              aria-current={index === now ? 'step' : undefined}
              className={`relative flex flex-col items-center gap-2 px-1 text-center text-xs font-semibold sm:text-sm ${index > now ? 'text-muted' : ''}`}
            >
              {index > 0 && (
                <span
                  aria-hidden="true"
                  className={`absolute top-2.5 right-1/2 w-full border-t-2 border-dashed ${index <= now ? 'border-primary' : 'border-border-strong'}`}
                />
              )}
              <span
                aria-hidden="true"
                className={`relative size-5 rounded-full border-4 ${index < now ? 'bg-primary border-primary' : index === now ? 'bg-sun border-primary' : 'bg-surface border-border-strong'}`}
              />
              {t(`phase.${phase}.short`)}
            </li>
          ))}
        </ol>
        <p>
          <strong>{t(`phase.${contest.phase}.title`)}</strong> {t(`phase.${contest.phase}.text`)}
        </p>
      </section>
      <LinkTabs
        label={t('views')}
        tabs={tabs.map((item) => ({
          href: `/contests/${contest.slug}${item === 'about' ? '' : `?tab=${item}`}`,
          label: t(`tab.${item}`),
          active: item === tab,
        }))}
      />
      {children}
    </div>
  );
}
