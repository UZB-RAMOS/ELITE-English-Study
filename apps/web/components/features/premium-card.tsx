import { getPremium } from '@voyage/db';
import { economyConfig, formatShortDate } from '@voyage/shared';
import { Check, Crown } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { Duo } from '@/components/ui/duo';
import { db } from '@/lib/db';
import { activeProviders } from '@/lib/payments';
import { ActionButton } from './action-button';
import { PayForm } from './pay-form';

/** Plans, benefits from the economy config, state of the subscription and the checkout. */
export async function PremiumCard({ userId }: { userId: string }) {
  const [t, premium] = await Promise.all([getTranslations('premium'), getPremium(db(), userId)]);
  const { premium: config, tutor } = economyConfig;
  const benefits = [
    t('benefit.cards', { count: config.extraCards }),
    t('benefit.tutor', { count: tutor.premiumPerDay, free: tutor.freePerDay }),
    t('benefit.shield', { count: config.shieldsPerMonth }),
    t('benefit.outfit'),
  ];
  const date = premium ? formatShortDate(premium.until) : '';
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 md:grid-cols-2">
      <section className="card space-y-4">
        <h2 className="flex items-center gap-2 text-2xl font-bold">
          <Duo icon={Crown} className="size-7" />
          {t('chip')}
        </h2>
        {premium?.active && <p className="text-success font-semibold">{t(premium.cancelled ? 'endsOn' : 'active', { date })}</p>}
        {premium && !premium.active && <p className="text-warning font-semibold">{t('ended', { date })}</p>}
        <ul className="space-y-3">
          {benefits.map((text) => (
            <li key={text} className="flex gap-3">
              <Check className="text-success mt-0.5 size-5 shrink-0" aria-hidden="true" />
              {text}
            </li>
          ))}
        </ul>
        <p className="text-muted text-sm">{t('terms')}</p>
        {premium?.active && !premium.cancelled && (
          <ActionButton label={t('cancel')} path="/api/premium" method="DELETE" confirm={{ title: t('cancelTitle'), text: t('cancelText', { date }) }} />
        )}
      </section>
      <section className="card">
        <PayForm
          plans={config.plans as { key: 'month' | 'quarter' | 'year'; months: number; som: number }[]}
          providers={activeProviders().map(({ key, label }) => ({ key, label }))}
        />
      </section>
    </div>
  );
}
