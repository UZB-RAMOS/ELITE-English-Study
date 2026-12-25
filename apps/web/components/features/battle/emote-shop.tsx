'use client';
import type { EmoteItem } from '@voyage/db';
import { EMOTE_SLOTS } from '@voyage/shared';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Bolts, Coins } from '@/components/ui/coins';
import { FormError } from '@/components/ui/form-error';
import { callApi, type ApiResult } from '@/lib/client-api';
import { EMOTE_FACES, type EmoteKey } from '@/lib/emotes';

/** Slots accept a drop on a computer; a tap on the emote and then on the slot does the same everywhere. */
export function EmoteShop({ emotes }: { emotes: EmoteItem[] }) {
  const t = useTranslations('battle');
  const words = useTranslations('common');
  const router = useRouter();
  const [picked, setPicked] = useState<string | null>(null);
  const [result, setResult] = useState<ApiResult<unknown> | null>(null);
  const [pending, setPending] = useState(false);
  const slots = Array.from({ length: EMOTE_SLOTS }, (_, slot) => emotes.find((emote) => emote.slot === slot)?.key ?? null);
  const call = async (path: string, body: unknown, method = 'POST') => {
    setPending(true);
    const response = await callApi(path, body, method);
    setResult(response);
    setPending(false);
    if (response.ok) router.refresh();
  };
  const assign = (slot: number, key: string | null) => {
    if (!key && !slots[slot]) return;
    setPicked(null);
    void call('/api/battle/emotes', { slots: slots.map((now, index) => (index === slot ? key : now === key ? (slots[slot] ?? null) : now)) }, 'PUT');
  };
  const name = (key: string) => t(`emote.${key as EmoteKey}`);
  return (
    <div className="space-y-5">
      <section className="card space-y-3">
        <h2 className="text-lg font-bold">{t('slots')}</h2>
        <p className="text-muted text-sm">{t('slotsHint')}</p>
        <div className="grid max-w-md grid-cols-4 gap-3">
          {slots.map((key, slot) => (
            <button
              key={slot}
              type="button"
              disabled={pending}
              aria-label={key ? t('slotWith', { number: slot + 1, name: name(key) }) : t('slotEmpty', { number: slot + 1 })}
              onClick={() => assign(slot, picked)}
              onDragOver={(event) => event.preventDefault()}
              onDrop={(event) => {
                event.preventDefault();
                assign(slot, event.dataTransfer.getData('text/plain') || null);
              }}
              className={`rounded-control bg-surface-2 grid aspect-square place-items-center border-2 border-dashed text-3xl ${picked ? 'border-primary' : 'border-border-strong'}`}
            >
              {key ? EMOTE_FACES[key as EmoteKey] : '+'}
            </button>
          ))}
        </div>
        <p role="status" className="text-accent min-h-6 text-sm font-medium">
          {picked ? t('chooseSlot', { name: name(picked) }) : ''}
        </p>
        <FormError result={result} />
      </section>
      <section className="space-y-3">
        <p className="text-muted">{t('forever')}</p>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
          {emotes.map((emote) => (
            <li key={emote.key} className="card flex flex-col items-center gap-2 p-3! text-center">
              <span
                draggable={emote.owned}
                onDragStart={(event) => event.dataTransfer.setData('text/plain', emote.key)}
                aria-hidden="true"
                className={`text-4xl ${emote.owned ? 'cursor-grab' : 'opacity-70'}`}
              >
                {EMOTE_FACES[emote.key as EmoteKey]}
              </span>
              <span className="font-semibold">{name(emote.key)}</span>
              {emote.owned ? (
                <button
                  type="button"
                  aria-pressed={picked === emote.key}
                  disabled={pending}
                  onClick={() => setPicked(picked === emote.key ? null : emote.key)}
                  aria-label={`${t('place4')}: ${name(emote.key)}`}
                  className="btn btn-secondary aria-pressed:bg-primary aria-pressed:text-primary-contrast mt-auto w-full px-2!"
                >
                  {t('place4')}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => void call(`/api/battle/emotes/${emote.key}`, {})}
                  aria-label={`${t('buyName', { name: name(emote.key) })}, ${words(emote.currency === 'COIN' ? 'coins' : 'bolts', { count: emote.price })}`}
                  className="btn btn-primary mt-auto w-full px-2! tabular-nums"
                >
                  {emote.currency === 'COIN' ? <Coins count={emote.price} /> : <Bolts count={emote.price} />}
                </button>
              )}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
