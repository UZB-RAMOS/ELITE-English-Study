'use client';
import { equip, titleOf, type HeroItem, type HeroSlot, type Loadout } from '@voyage/shared';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import type { PUT } from '@/app/api/me/hero/route';
import { Hero } from '@/components/hero/hero';
import { FormError } from '@/components/ui/form-error';
import { callRoute } from '@/lib/client-api';
import { useRequest } from '@/lib/use-request';

const SLOTS: HeroSlot[] = ['CHARACTER', 'OUTFIT', 'FRAME', 'BACKGROUND'];

export function HeroEditor({ saved, owned }: { saved: Loadout; owned: HeroItem[] }) {
  const t = useTranslations();
  const locale = useLocale();
  const router = useRouter();
  const [loadout, setLoadout] = useState(saved);
  const [slot, setSlot] = useState<HeroSlot>('CHARACTER');
  const { pending, result, run, clear } = useRequest<null>();
  const worn = new Set([loadout.characterSku, loadout.backgroundSku, loadout.frameSku, ...loadout.outfitSkus]);
  const changed = JSON.stringify(loadout) !== JSON.stringify(saved);
  const choose = (sku: string) => {
    setLoadout(equip(loadout, sku));
    clear();
  };
  const save = async () => {
    if ((await run(() => callRoute<typeof PUT>('/api/me/hero', loadout, 'PUT'))).ok) router.refresh();
  };
  const names = owned
    .filter((item) => worn.has(item.sku))
    .map((item) => titleOf(item, locale))
    .join(', ');
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[22rem_minmax(0,1fr)]">
      <section className="card space-y-4">
        <Hero loadout={loadout} label={t('hero.alt', { items: names })} sizes="19rem" className="rounded-control mx-auto w-full max-w-80" />
        <button type="button" className="btn btn-primary w-full" disabled={!changed || pending} onClick={() => void save()}>
          {t('hero.save')}
        </button>
        <FormError result={result} />
        <p role="status" className="text-success text-center text-sm empty:hidden">
          {result?.ok && !changed && t('hero.saved')}
        </p>
      </section>
      <section className="card space-y-4">
        <div role="group" aria-label={t('shop.slots')} className="flex flex-wrap gap-2">
          {SLOTS.map((key) => (
            <button
              key={key}
              type="button"
              aria-pressed={key === slot}
              onClick={() => setSlot(key)}
              className="btn btn-secondary aria-pressed:bg-primary aria-pressed:text-primary-contrast px-4"
            >
              {t(`shop.slot.${key}`)}
            </button>
          ))}
        </div>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
          {owned
            .filter((item) => item.slot === slot)
            .map((item) => (
              <li key={item.sku}>
                <button
                  type="button"
                  aria-pressed={worn.has(item.sku)}
                  onClick={() => choose(item.sku)}
                  className="border-border aria-pressed:border-primary rounded-control w-full space-y-2 border-2 p-2 text-left text-sm font-semibold"
                >
                  <Hero loadout={worn.has(item.sku) ? loadout : equip(loadout, item.sku)} className="rounded-control w-full" />
                  <span className="block">{titleOf(item, locale)}</span>
                </button>
              </li>
            ))}
        </ul>
        <Link href={`/shop?section=hero&slot=${slot.toLowerCase()}`} className="btn btn-secondary">
          {t('hero.more')}
        </Link>
      </section>
    </div>
  );
}
