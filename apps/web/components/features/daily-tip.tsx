'use client';
import { X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { Mascot } from '@/components/ui/mascot';

const KEY = 'fox-tip';
export type TipNumber = '1' | '2' | '3' | '4' | '5' | '6' | '7';

/** One tip from the fox per day. The day it was closed is remembered on this device only. */
export function DailyTip({ tip, day }: { tip: TipNumber; day: string }) {
  const t = useTranslations();
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (localStorage.getItem(KEY) === day) return;
    const timer = setTimeout(() => setVisible(true), 800);
    return () => clearTimeout(timer);
  }, [day]);
  if (!visible) return null;
  const close = () => {
    localStorage.setItem(KEY, day);
    setVisible(false);
  };
  return (
    <aside aria-label={t('mascot.label')} className="tile poster-umber flex h-full items-center gap-4 pr-16!">
      <Mascot pose="wave" className="size-28" />
      <p className="text-xl font-semibold text-pretty">{t(`mascot.tips.${tip}`)}</p>
      <button type="button" aria-label={t('common.close')} onClick={close} className="absolute top-2 right-2 grid size-11 place-items-center">
        <X className="size-5" aria-hidden="true" />
      </button>
    </aside>
  );
}
