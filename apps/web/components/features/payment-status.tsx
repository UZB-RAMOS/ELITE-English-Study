'use client';
import { formatMoney, type PaymentState } from '@voyage/shared';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { callApi } from '@/lib/client-api';

const TRIES = 60;
/** Asks the server every two seconds; the address of this page never proves anything. */
export function PaymentStatus({ id, initial, amount }: { id: string; initial: PaymentState; amount: number }) {
  const t = useTranslations('payments');
  const locale = useLocale();
  const [state, setState] = useState(initial);
  const [tries, setTries] = useState(0);
  const waiting = state === 'PENDING';
  useEffect(() => {
    if (!waiting || tries >= TRIES) return;
    const timer = setTimeout(async () => {
      const response = await callApi<{ state: PaymentState }>(`/api/payments/${id}`, undefined, 'GET');
      if (response.ok) setState(response.data.state);
      setTries(tries + 1);
    }, 2000);
    return () => clearTimeout(timer);
  }, [id, waiting, tries]);
  return (
    <div className="card space-y-4 text-center">
      <p className="text-muted">{formatMoney(amount, locale)}</p>
      <p role="status" className={`font-display text-2xl font-bold ${state === 'PAID' ? 'text-success' : waiting ? '' : 'text-danger'}`}>
        {t(`result.${waiting ? 'WAIT' : state === 'PAID' ? 'PAID' : 'FAIL'}`)}
      </p>
      {waiting && tries >= TRIES && <p className="text-muted">{t('later')}</p>}
      {state === 'PAID' && (
        <a href={`/api/payments/${id}/receipt`} className="btn btn-secondary w-full">
          {t('receiptPdf')}
        </a>
      )}
      <Link href="/payments?tab=history" className="btn btn-primary w-full">
        {t('toHistory')}
      </Link>
    </div>
  );
}
