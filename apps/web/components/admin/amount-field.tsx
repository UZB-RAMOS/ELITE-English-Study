'use client';
import { formatMoney, type Locale } from '@voyage/shared';
import { useLocale, useTranslations } from 'next-intl';
import { useRef } from 'react';

/** The sum to write down, with the sums that are paid most often one tap away. */
export function AmountField({ first, amounts, min, max }: { first?: number; amounts: number[]; min: number; max: number }) {
  const t = useTranslations('payments');
  const locale = useLocale() as Locale;
  const field = useRef<HTMLInputElement>(null);
  return (
    <div className="space-y-2">
      <label className="grid gap-1 text-sm font-medium">
        <span>{t('amount')}</span>
        <input
          ref={field}
          type="number"
          name="amountSom"
          required
          min={min}
          max={max}
          defaultValue={first}
          className="field text-lg! font-semibold tabular-nums"
        />
      </label>
      {amounts.length > 1 && (
        <div role="group" aria-label={t('quick')} className="flex flex-wrap gap-2">
          {amounts.map((amount) => (
            <button key={amount} type="button" className="btn btn-secondary px-3! text-sm" onClick={() => (field.current!.value = String(amount))}>
              {formatMoney(amount, locale)}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
