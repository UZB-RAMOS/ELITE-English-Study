'use client';
import { X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Dialog as Radix } from 'radix-ui';
import type { DialogProps } from './dialog';

const PLACE = {
  dialog:
    'max-h-[88dvh] rounded-b-none sm:inset-auto sm:top-1/2 sm:left-1/2 sm:w-[min(32rem,calc(100vw-2rem))] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-b-card',
  panel: 'top-0 max-h-dvh rounded-none sm:inset-auto sm:top-18 sm:right-4 sm:max-h-[calc(100dvh-6rem)] sm:w-[26rem] sm:rounded-card',
};

/** Bottom sheet on phones, centred dialog from `sm` up. Radix traps the focus and gives it back to the button that opened it. */
export default function DialogBody({ title, description, variant = 'dialog', children, onOpenChange }: Omit<DialogProps, 'trigger' | 'open'>) {
  const t = useTranslations('common');
  return (
    <Radix.Root open onOpenChange={onOpenChange}>
      <Radix.Portal>
        <Radix.Overlay className="fixed inset-0 z-40 bg-black/60" />
        <Radix.Content
          className={`card fixed inset-x-0 bottom-0 z-50 overflow-y-auto pb-[max(1.25rem,env(safe-area-inset-bottom))] ${PLACE[variant]}`}
          {...(!description && { 'aria-describedby': undefined })}
        >
          <div className="mb-3 flex items-start justify-between gap-3">
            <Radix.Title className="font-display text-xl font-bold">{title}</Radix.Title>
            <Radix.Close className="hover:bg-surface-2 rounded-control -mt-1.5 -mr-1.5 grid size-11 shrink-0 place-items-center" aria-label={t('close')}>
              <X className="size-5" aria-hidden="true" />
            </Radix.Close>
          </div>
          {description && <Radix.Description className="text-muted mb-4">{description}</Radix.Description>}
          {children}
        </Radix.Content>
      </Radix.Portal>
    </Radix.Root>
  );
}
