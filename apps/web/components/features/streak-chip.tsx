'use client';
import { Flame, ShieldCheck } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Counter } from '@/components/ui/counter';
import { Dialog } from '@/components/ui/dialog';

export function StreakChip({ count, best, shields }: { count: number; best: number; shields: number }) {
  const t = useTranslations('streak');
  const [open, setOpen] = useState(false);
  return (
    <Dialog
      title={t('title')}
      description={t('text')}
      open={open}
      onOpenChange={setOpen}
      trigger={
        <button
          type="button"
          aria-label={t('label', { count })}
          title={t('label', { count })}
          className="bg-surface-2 rounded-control inline-flex min-h-11 items-center gap-1 px-2 font-bold sm:px-3"
        >
          <Flame className={`size-4 ${count ? 'text-warning' : 'text-muted'}`} aria-hidden="true" />
          <Counter value={count} />
        </button>
      }
    >
      <dl className="grid grid-cols-2 gap-3">
        {(
          [
            ['best', best],
            ['shields', shields],
          ] as const
        ).map(([key, value]) => (
          <div key={key} className="bg-surface-2 rounded-control p-3">
            <dt className="text-muted text-sm">{t(key)}</dt>
            <dd className="text-2xl font-bold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="text-muted mt-4 text-sm">{t('shieldText')}</p>
      <Link href="/shop?section=digital" onClick={() => setOpen(false)} className="btn btn-secondary mt-3">
        <ShieldCheck className="size-5" aria-hidden="true" />
        {t('getShield')}
      </Link>
    </Dialog>
  );
}
