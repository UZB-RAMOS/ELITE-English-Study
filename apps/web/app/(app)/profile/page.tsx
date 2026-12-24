import { getLoadouts, getOwnedHeroSkus } from '@voyage/db';
import { CEFR_NAMES, formatShortDate, HERO_ITEMS } from '@voyage/shared';
import { CalendarDays, Settings } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { ActionButton } from '@/components/features/action-button';
import { BioForm } from '@/components/features/bio-form';
import { HeroEditor } from '@/components/features/hero-editor';
import { Badges, Statistics } from '@/components/features/student-card';
import { PrivacyForm } from '@/components/features/privacy-form';
import { Hero } from '@/components/hero/hero';
import type { StepNumber } from '@/lib/steps';
import { LinkTabs } from '@/components/ui/link-tabs';
import { db } from '@/lib/db';
import { requireStudent, type SessionUser } from '@/lib/session';

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getTranslations('profile'))('title') });
const TABS = ['card', 'avatar', 'privacy'] as const;

export default async function OwnProfilePage({ searchParams }: PageProps<'/profile'>) {
  const [user, query, t] = [await requireStudent(), await searchParams, await getTranslations('profile')];
  const tab = TABS.find((item) => item === query.tab) ?? 'card';
  return (
    <div className="space-y-3">
      <h1 className="page-title">{t('title')}</h1>
      <LinkTabs label={t('title')} tabs={TABS.map((item) => ({ href: `/profile?tab=${item}`, label: t(`tab.${item}`), active: item === tab }))} />
      {tab === 'card' && <CardPage user={user} />}
      {tab === 'avatar' && <AvatarPage userId={user.id} />}
      {tab === 'privacy' && <PrivacyPage user={user} />}
    </div>
  );
}

async function CardPage({ user }: { user: SessionUser }) {
  const [t, steps, loadouts, account] = await Promise.all([
    getTranslations('profile'),
    getTranslations('steps'),
    getLoadouts(db(), [user.id]),
    db().user.findUniqueOrThrow({
      where: { id: user.id },
      select: {
        bio: true,
        branch: { select: { name: true } },
        enrollments: { where: { active: true }, select: { group: { select: { code: true } } } },
        certificates: { orderBy: { issuedAt: 'desc' }, select: { id: true, code: true, title: true } },
      },
    }),
  ]);
  const facts: [string, string][] = [
    [t('step'), steps(`${user.level as StepNumber}`)],
    [t('cefr'), user.cefr ? CEFR_NAMES[user.cefr] : t('noCefr')],
    [t('group'), account.enrollments.map(({ group }) => group.code).join(', ') || '—'],
    [t('branch'), account.branch?.name ?? '—'],
  ];
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-3 xl:grid-cols-[24rem_minmax(0,1fr)]">
      <div className="space-y-3">
        <section aria-label={t('card')} className="tile poster-ink space-y-5">
          <div className="flex gap-4 sm:gap-6 xl:flex-col">
            <Hero
              loadout={loadouts.get(user.id)!}
              sizes="(min-width: 1280px) 21rem, 40vw"
              className="rounded-control w-2/5 max-w-64 shrink-0 self-start xl:w-full xl:max-w-none"
            />
            <div className="min-w-0 space-y-3">
              <p className="text-2xl leading-none font-bold tracking-[-0.035em] break-words sm:text-4xl">
                {user.name} {user.surname}
              </p>
              <dl className="space-y-1.5 max-sm:text-sm">
                {facts.map(([name, value]) => (
                  <div key={name}>
                    <dt className="inline">{name}: </dt>
                    <dd className="inline font-bold">{value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
          <p>{account.bio || t('noBio')}</p>
          <BioForm bio={account.bio} />
        </section>
        <nav className="grid gap-2">
          <Link href="/attendance" className="btn btn-secondary justify-start">
            <CalendarDays className="size-5" aria-hidden="true" />
            {t('attendance')}
          </Link>
          <Link href="/settings" className="btn btn-secondary justify-start">
            <Settings className="size-5" aria-hidden="true" />
            {t('settings')}
          </Link>
        </nav>
      </div>
      <div className="space-y-3">
        <Badges userId={user.id} own />
        <Statistics userId={user.id} />
        <section className="card space-y-3">
          <h2 className="text-lg font-bold">{t('certificates')}</h2>
          {account.certificates.length === 0 && <p className="text-muted">{t('noCertificates')}</p>}
          <ul className="space-y-2">
            {account.certificates.map((item) => (
              <li key={item.id} className="flex flex-wrap items-center justify-between gap-3">
                <Link href={`/verify/${item.code}`} className="text-accent inline-flex min-h-11 items-center font-medium underline">
                  {item.title}
                </Link>
                <a href={`/api/certificates/${item.code}`} className="btn btn-secondary">
                  {t('download')}
                </a>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}

async function AvatarPage({ userId }: { userId: string }) {
  const [owned, loadouts] = await Promise.all([getOwnedHeroSkus(db(), userId), getLoadouts(db(), [userId])]);
  return <HeroEditor saved={loadouts.get(userId)!} owned={HERO_ITEMS.filter((item) => owned.has(item.sku))} />;
}

async function PrivacyPage({ user }: { user: SessionUser }) {
  const [t, account, request] = await Promise.all([
    getTranslations('profile'),
    db().user.findUniqueOrThrow({
      where: { id: user.id },
      select: { nameMode: true, nickname: true, publicProfile: true, publicName: true, parentConsentAt: true },
    }),
    db().dataRequest.count({ where: { userId: user.id, kind: 'DELETE', state: 'OPEN' } }),
  ]);
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-3 lg:grid-cols-2">
      <PrivacyForm
        saved={{ nameMode: account.nameMode, nickname: account.nickname ?? '', publicProfile: account.publicProfile }}
        publicName={account.publicName}
      />
      <section className="card space-y-4">
        <h2 className="text-lg font-bold">{t('data')}</h2>
        <p>{account.parentConsentAt ? t('consent', { date: formatShortDate(account.parentConsentAt) }) : t('noConsent')}</p>
        <p className="text-muted">{t('dataText')}</p>
        <a href="/api/me/data" download className="btn btn-secondary">
          {t('export')}
        </a>
        {request > 0 ? (
          <p className="font-medium">{t('eraseSent')}</p>
        ) : (
          <ActionButton label={t('erase')} path="/api/me/data" method="DELETE" confirm={{ title: t('erase'), text: t('eraseText') }} done={t('eraseSent')} />
        )}
      </section>
    </div>
  );
}
