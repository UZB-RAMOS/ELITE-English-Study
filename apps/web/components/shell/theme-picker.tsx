'use client';
import { Check, Lock, Palette } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Dialog } from '@/components/ui/dialog';
import { applyMode, applyTheme } from '@/lib/apply-theme';
import { callApi } from '@/lib/client-api';
import { MODES, THEMES, type Mode, type Theme } from '@/lib/looks';
import { toast } from '@/lib/toast';

export interface Appearance {
  theme: Theme;
  mode: Mode;
  owned: Theme[];
}

/** Every theme is shown in its own colours, so the choice is made by eye. */
export function ThemePicker({ theme, mode, owned }: Appearance) {
  const t = useTranslations();
  const router = useRouter();
  const [look, setLook] = useState({ theme, mode });
  const save = async (change: Partial<typeof look>) => {
    const before = look;
    const next = { ...look, ...change };
    const show = (value: typeof look) => {
      setLook(value);
      applyTheme(value.theme);
      applyMode(value.mode);
    };
    show(next);
    const result = await callApi('/api/me/preferences', change, 'PATCH');
    if (result.ok) return router.refresh();
    show(before);
    toast(t(`errors.${result.code}`), 'bad');
  };
  return (
    <div className="space-y-5">
      <fieldset className="space-y-2">
        <legend className="mb-2 text-sm font-medium">{t('themes.label')}</legend>
        <div className="grid grid-cols-2 gap-2">
          {THEMES.map((item) => {
            const locked = !owned.includes(item);
            const body = (
              <>
                <span className="flex w-full items-center justify-between gap-2">
                  <span className="font-display font-bold">{item}</span>
                  {locked ? (
                    <Lock className="size-4" aria-hidden="true" />
                  ) : (
                    look.theme === item && <Check className="text-primary size-5" aria-hidden="true" />
                  )}
                </span>
                <span className="text-muted text-xs">{t(`themes.about.${item}`)}</span>
                <span className="mt-1 flex w-full gap-1" aria-hidden="true">
                  <span className="bg-primary h-3 flex-1 rounded-full" />
                  <span className="bg-accent h-3 flex-1 rounded-full" />
                  <span className="bg-sun h-3 flex-1 rounded-full" />
                </span>
              </>
            );
            const style = 'bg-bg text-text rounded-control flex h-full w-full flex-col items-start gap-1 border-2 p-3 text-left';
            return (
              <div key={item} data-theme={item}>
                {locked ? (
                  <Link href="/shop?section=style" className={`${style} border-border relative`}>
                    {body}
                    <span className="sr-only">{t('themes.locked', { name: item })}</span>
                  </Link>
                ) : (
                  <button
                    type="button"
                    aria-pressed={look.theme === item}
                    onClick={() => save({ theme: item })}
                    className={`${style} border-border aria-pressed:border-primary`}
                  >
                    {body}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </fieldset>
      <div role="group" aria-label={t('themes.mode')} className="bg-surface-2 rounded-control flex p-1">
        {MODES.map((item) => (
          <button
            key={item}
            type="button"
            aria-pressed={look.mode === item}
            onClick={() => save({ mode: item })}
            className="text-muted aria-pressed:bg-primary aria-pressed:text-primary-contrast rounded-control min-h-11 flex-1 px-2 text-sm font-semibold"
          >
            {t(`themes.modes.${item}`)}
          </button>
        ))}
      </div>
    </div>
  );
}

export function AppearanceButton(props: Appearance) {
  const t = useTranslations('themes');
  return (
    <Dialog
      title={t('title')}
      variant="panel"
      trigger={
        <button type="button" aria-label={t('title')} title={t('title')} className="bg-surface-2 rounded-control grid size-11 shrink-0 place-items-center">
          <Palette className="size-5" aria-hidden="true" />
        </button>
      }
    >
      <ThemePicker {...props} />
    </Dialog>
  );
}
