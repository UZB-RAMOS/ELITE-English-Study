'use client';
import { formatMoney, formatNumber } from '@voyage/shared';
import { useRouter } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { useRef, useState, type FormEvent } from 'react';
import type { POST } from '@/app/api/payments/route';
import { FormError } from '@/components/ui/form-error';
import { callRoute } from '@/lib/client-api';
import { useRequest } from '@/lib/use-request';

type PlanKey = 'month' | 'quarter' | 'year';
interface Common {
  providers: { key: string; label: string }[];
}
type Props = Common & ({ amounts: number[]; min: number; max: number; plans?: undefined } | { plans: { key: PlanKey; months: number; som: number }[] });

/** The browser proposes only a tuition amount or the key of a plan; prices and results come from the server. */
export function PayForm(props: Props) {
  const { providers, plans } = props;
  const t = useTranslations();
  const locale = useLocale();
  const router = useRouter();
  const [amount, setAmount] = useState(plans ? 0 : (props.amounts[0] ?? 0));
  const [plan, setPlan] = useState(plans?.[0]?.key ?? 'month');
  const [provider, setProvider] = useState(providers[0]?.key ?? '');
  const { pending, result, run } = useRequest<{ url: string }>();
  const requestKey = useRef('');
  const ready = plans ? true : amount >= props.min && amount <= props.max;
  const price = plans ? (plans.find((item) => item.key === plan)?.som ?? 0) : amount;
  const fresh =
    <T,>(set: (value: T) => void) =>
    (value: T) => {
      requestKey.current = '';
      set(value);
    };
  const change = fresh(setAmount);
  const pay = async (event: FormEvent) => {
    event.preventDefault();
    requestKey.current ||= crypto.randomUUID();
    const common = { provider, requestKey: requestKey.current };
    const answer = await run(() =>
      callRoute<typeof POST>('/api/payments', plans ? { type: 'PREMIUM', plan, ...common } : { type: 'TUITION', amountSom: amount, ...common }),
    );
    if (!answer.ok) return;
    if (answer.data.url.startsWith('/')) router.push(answer.data.url);
    else window.location.assign(answer.data.url);
  };
  return (
    <form onSubmit={pay} className="space-y-4">
      {plans ? (
        <fieldset className="space-y-2">
          <legend className="mb-1 font-medium">{t('premium.plan')}</legend>
          {plans.map((item) => (
            <label
              key={item.key}
              className="border-border-strong has-checked:border-primary has-focus-visible:outline-focus-ring rounded-control flex min-h-14 cursor-pointer items-center gap-3 border-2 px-4 has-focus-visible:outline-3"
            >
              <input type="radio" name="plan" checked={plan === item.key} onChange={() => fresh(setPlan)(item.key)} className="accent-primary size-5" />
              <span className="flex-1 font-semibold">{t(`premium.plans.${item.key}`)}</span>
              <span className="text-right">
                <span className="block font-bold tabular-nums">{formatMoney(item.som, locale)}</span>
                {item.months > 1 && (
                  <span className="text-muted block text-sm">{t('premium.perMonth', { amount: formatMoney(Math.round(item.som / item.months), locale) })}</span>
                )}
              </span>
            </label>
          ))}
        </fieldset>
      ) : (
        <>
          <label className="grid gap-1 font-medium">
            <span>{t('payments.amount')}</span>
            <span className="relative block">
              <input
                inputMode="numeric"
                value={amount ? formatNumber(amount) : ''}
                onChange={(event) => change(Number(event.target.value.replace(/\D/g, '').slice(0, 9)))}
                aria-invalid={!ready || undefined}
                aria-describedby="amount-range"
                className="field pr-16 text-lg font-bold tabular-nums"
              />
              <span aria-hidden="true" className="text-muted absolute inset-y-0 right-3 grid place-items-center">
                {t('payments.som')}
              </span>
            </span>
          </label>
          <p id="amount-range" className="text-muted text-sm">
            {t('payments.range', { min: formatMoney(props.min, locale), max: formatMoney(props.max, locale) })}
          </p>
          <div role="group" aria-label={t('payments.quick')} className="flex flex-wrap gap-2 empty:hidden">
            {props.amounts.map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={value === amount}
                onClick={() => change(value)}
                className="btn btn-secondary aria-pressed:bg-primary aria-pressed:text-primary-contrast px-4! tabular-nums"
              >
                {formatMoney(value, locale)}
              </button>
            ))}
          </div>
        </>
      )}
      {providers.length > 1 && (
        <fieldset className="flex flex-wrap gap-4">
          <legend className="mb-1 font-medium">{t('payments.provider')}</legend>
          {providers.map(({ key, label }) => (
            <label key={key} className="flex min-h-11 items-center gap-2">
              <input type="radio" name="provider" checked={provider === key} onChange={() => fresh(setProvider)(key)} className="accent-primary size-5" />
              {label}
            </label>
          ))}
        </fieldset>
      )}
      <FormError result={result} />
      <button type="submit" className="btn btn-sun w-full" disabled={pending || Boolean(result?.ok) || !ready || !provider}>
        {t('payments.pay', { amount: formatMoney(price, locale) })}
      </button>
      <p className="text-muted text-sm">{providers.length ? t('payments.safe') : t('payments.notConfigured')}</p>
    </form>
  );
}
