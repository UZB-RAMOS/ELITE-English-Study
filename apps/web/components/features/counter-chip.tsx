import type { ComponentProps, ReactNode } from 'react';
import { Counter } from '@/components/ui/counter';

/** A number of the top bar with its sign and its name: a bare number beside a sign says nothing to a new student. */
export function CounterChip({ glyph, value, name, className = '', ...button }: ComponentProps<'button'> & { glyph: ReactNode; value: number; name: string }) {
  return (
    <button
      type="button"
      className={`bg-surface-2 rounded-control inline-flex min-h-11 shrink-0 items-center gap-1 px-1 text-left min-[22rem]:px-1.5 min-[25rem]:gap-1.5 min-[25rem]:px-2 sm:px-3 ${className}`}
      {...button}
    >
      {glyph}
      <span className="block">
        <span className="block leading-4 font-bold">
          <Counter value={value} />
        </span>
        <span className="text-muted block text-[0.6875rem] leading-3 font-medium">{name}</span>
      </span>
    </button>
  );
}
