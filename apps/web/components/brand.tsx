import { BRAND } from '@voyage/shared';

/** The letters of the logo, a little heavier than on the sign because they are small here. */
const LETTERS =
  'M0 0H134V15H20V109H120V124H20V175H134V190H0ZM162 0H182V175H297V190H162ZM321 0H341V190H321ZM365 0H503V15H444V190H424V15H365ZM530 0H664V15H550V109H650V124H550V175H664V190H530Z';

/** Emblem and name. `nameClass` hides the name visually where only the emblem fits. */
export function Brand({ nameClass }: { nameClass?: string }) {
  return (
    <span className="inline-flex items-center gap-3">
      {/* eslint-disable-next-line @next/next/no-img-element -- a small vector picture gains nothing from the image service */}
      <img src="/brand/logo-mark.svg" alt="" width={48} height={48} className="size-12 shrink-0" />
      <span className={nameClass}>
        <span className="sr-only">{BRAND.short} </span>
        <svg viewBox="0 0 664 190" fill="currentColor" aria-hidden="true" className="h-[1.2rem] w-auto">
          <path d={LETTERS} />
        </svg>
        <span className="mt-1 block text-xs leading-none font-medium whitespace-nowrap">{BRAND.line}</span>
      </span>
    </span>
  );
}
