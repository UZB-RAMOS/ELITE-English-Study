'use client';
import { ShieldCheck } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Dialog } from '@/components/ui/dialog';
import { Duo } from '@/components/ui/duo';
import { FlameGlyph } from '@/components/ui/glyphs';
import { CounterChip } from './counter-chip';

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
        <CounterChip
          glyph={<FlameGlyph className={`size-6 shrink-0 ${count ? '' : 'opacity-60 grayscale'}`} />}
          value={count}
          name={t('short')}
          title={t('label', { count })}
        />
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
        <Duo icon={ShieldCheck} className="size-5" />
        {t('getShield')}
      </Link>
    </Dialog>
  );
}
