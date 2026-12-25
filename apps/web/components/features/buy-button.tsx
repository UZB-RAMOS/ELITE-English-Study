'use client';
import { formatNumber } from '@voyage/shared';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useRef, useState } from 'react';
import type { POST } from '@/app/api/shop/purchases/route';
import { Coins } from '@/components/ui/coins';
import { Dialog } from '@/components/ui/dialog';
import { FormError } from '@/components/ui/form-error';
import { callRoute } from '@/lib/client-api';
import { useRequest } from '@/lib/use-request';

interface Props {
  productId: string;
  title: string;
  price: number;
  balance: number;
  kind: string;
}
export function BuyButton({ productId, title, price, balance, kind }: Props) {
  const t = useTranslations('shop');
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const { pending, result, run, clear } = useRequest<{ code: string }>();
  // The same key is sent again after a network failure, so one confirmation can never charge twice.
  const requestKey = useRef('');
  const change = (next: boolean) => {
    if (next) {
      requestKey.current = crypto.randomUUID();
      clear();
    } else if (result?.ok) router.refresh();
    setOpen(next);
  };
  const buy = () => run(() => callRoute<typeof POST>('/api/shop/purchases', { productId, requestKey: requestKey.current }));
  const after = balance - price;
  return (
    <Dialog
      title={result?.ok ? t('done') : t('confirm')}
      open={open}
      onOpenChange={change}
      trigger={
        <button type="button" aria-label={`${t('buy')}: ${title}`} className="btn btn-primary w-full">
          {t('buy')}
        </button>
      }
    >
      {result?.ok ? (
        <div role="status" className="space-y-3">
          <p className="font-semibold">{title}</p>
          {kind === 'PHYSICAL' && (
            <>
              <p className="text-muted">{t('codeHint')}</p>
              <p className="bg-surface-2 rounded-control py-3 text-center font-mono text-3xl font-bold tracking-widest">{result.data.code}</p>
            </>
          )}
          {kind === 'HERO_ITEM' && (
            <Link href="/profile?tab=avatar" className="btn btn-secondary w-full">
              {t('wear')}
            </Link>
          )}
          <button type="button" className="btn btn-primary w-full" onClick={() => change(false)}>
            {t('ok')}
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          <dl className="grid grid-cols-[1fr_auto] gap-y-2 tabular-nums">
            <dt className="text-muted">{title}</dt>
            <dd className="font-semibold">
              <Coins count={price} />
            </dd>
            <dt className="text-muted">{t('after')}</dt>
            <dd className={`font-semibold ${after < 0 ? 'text-danger' : ''}`}>
              <Coins count={after} />
            </dd>
          </dl>
          {after < 0 && <p className="text-danger text-sm">{t('short', { count: formatNumber(-after) })}</p>}
          <FormError result={result} />
          <button type="button" className="btn btn-primary w-full" disabled={pending || after < 0} onClick={() => void buy()}>
            {t('buy')}
          </button>
        </div>
      )}
    </Dialog>
  );
}
