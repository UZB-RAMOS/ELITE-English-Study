'use client';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { lazy, Suspense, useState } from 'react';

/** The conversation is not part of the first load of a page: it arrives with the first click and then stays. */
const Panel = lazy(() => import('./assistant-panel'));
/** Contests and games need the whole screen, and a helper would not be fair there. */
const HIDDEN = /^\/(battle|typing|games\/.+)/;

export function Assistant() {
  const t = useTranslations('assistant');
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [used, setUsed] = useState(false);
  if (HIDDEN.test(path)) return null;
  return (
    <>
      <button
        type="button"
        aria-label={t('open')}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={(event) => {
          event.currentTarget.focus();
          setUsed(true);
          setOpen(true);
        }}
        className="bg-primary border-primary fixed right-4 bottom-[calc(5.75rem+env(safe-area-inset-bottom))] z-20 grid size-14 place-items-center rounded-full border-2 shadow-lg md:right-6 md:bottom-6"
      >
        <Image src="/mascot/fox-happy.webp" alt="" width={112} height={112} className="size-12 rounded-full object-cover object-[50%_0%]" />
      </button>
      {used && (
        <Suspense>
          <Panel open={open} onOpenChange={setOpen} />
        </Suspense>
      )}
    </>
  );
}
