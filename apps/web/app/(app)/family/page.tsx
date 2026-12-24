import { getChildReport, getChildren } from '@voyage/db';
import { CEFR_NAMES } from '@voyage/shared';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { WeekReport } from '@/components/features/week-report';
import type { StepNumber } from '@/lib/steps';
import { Empty } from '@/components/ui/empty';
import { LinkTabs } from '@/components/ui/link-tabs';
import { db } from '@/lib/db';
import { requireUser } from '@/lib/session';

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getTranslations('nav'))('family') });

/** A parent sees only the children that the school linked to this account. */
export default async function FamilyPage({ searchParams }: PageProps<'/family'>) {
  const [user, query, t, steps] = [await requireUser('PARENT'), await searchParams, await getTranslations(), await getTranslations('steps')];
  const children = (await getChildren(db(), user.id)).map((row) => row.child);
  const child = children.find((item) => item.id === query.child) ?? children[0];
  const report = child && (await getChildReport(db(), user.id, child.id));
  return (
    <div className="max-w-4xl space-y-3">
      <h1 className="page-title">{t('nav.family')}</h1>
      {!child && <Empty text={t('report.noChildren')} />}
      {children.length > 1 && (
        <LinkTabs
          label={t('nav.family')}
          tabs={children.map((item) => ({ href: `/family?child=${item.id}`, label: `${item.name} ${item.surname}`, active: item.id === child!.id }))}
        />
      )}
      {child && report && (
        <section className="card space-y-4">
          <div>
            <h2 className="text-xl font-bold">
              {child.name} {child.surname}
            </h2>
            <p>
              {steps(`${child.level as StepNumber}`)}
              {child.cefr && `, ${CEFR_NAMES[child.cefr]}`}
            </p>
          </div>
          <WeekReport report={report} />
        </section>
      )}
    </div>
  );
}
