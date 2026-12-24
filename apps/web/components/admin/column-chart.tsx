'use client';
import { useState, type KeyboardEvent, type PointerEvent } from 'react';

export interface Column {
  /** Under the axis. Empty where there is no room for every name. */
  tick: string;
  /** The full name in the window that follows the pointer. */
  name: string;
  value: number;
  text: string;
}
/** One measure over time. The pointer or the arrow keys read every column; the page also has the numbers as text or as a table. */
export function ColumnChart({
  label,
  columns,
  top,
  height = 'h-36',
}: {
  label: string;
  columns: Column[];
  top: { value: number; text: string };
  height?: string;
}) {
  const [at, setAt] = useState<number | null>(null);
  const last = columns.length - 1;
  const point = (event: PointerEvent<HTMLElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    setAt(Math.max(0, Math.min(last, Math.floor(((event.clientX - box.left) / box.width) * columns.length))));
  };
  const press = (event: KeyboardEvent) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!step) return;
    event.preventDefault();
    setAt(Math.max(0, Math.min(last, (at ?? last) + step)));
  };
  const active = at === null ? null : columns[at]!;
  const side = at === null || at < columns.length / 3 ? 'left-0' : at > (columns.length * 2) / 3 ? 'right-0' : '';
  return (
    <figure className="min-w-0">
      <div aria-hidden="true" className="text-muted border-border border-b pb-1 text-xs tabular-nums">
        {top.text}
      </div>
      <div
        role="img"
        aria-label={`${label}. ${(active ? [active] : columns.filter((column) => column.value > 0)).map((column) => `${column.name}: ${column.text}`).join('; ')}`}
        tabIndex={0}
        onPointerMove={point}
        onPointerDown={point}
        onPointerLeave={() => setAt(null)}
        onFocus={(event) => event.currentTarget.matches(':focus-visible') && setAt(last)}
        onBlur={() => setAt(null)}
        onKeyDown={press}
        className={`border-border-strong relative flex touch-pan-y items-end border-b ${height}`}
      >
        {columns.map((column, index) => (
          <span key={column.name} className={`flex h-full flex-1 items-end justify-center px-px ${at === index ? 'bg-surface-2' : ''}`}>
            <span className="bg-accent block w-full max-w-6 rounded-t-[4px]" style={{ height: `${(column.value / top.value) * 100}%` }} />
          </span>
        ))}
        {active && (
          <span
            className={`bg-text text-bg rounded-control pointer-events-none absolute bottom-full z-10 mb-1 px-3 py-1.5 text-sm whitespace-nowrap ${side}`}
            style={side ? undefined : { left: `${((at! + 0.5) / columns.length) * 100}%`, transform: 'translateX(-50%)' }}
          >
            <strong className="block font-bold tabular-nums">{active.text}</strong>
            <span className="block text-xs">{active.name}</span>
          </span>
        )}
      </div>
      <div aria-hidden="true" className="text-muted flex pt-1 text-xs tabular-nums">
        {columns.map((column) => (
          <span key={column.name} className="flex flex-1 justify-center whitespace-nowrap">
            <span className="w-0 text-center">
              <span className="inline-block -translate-x-1/2">{column.tick}</span>
            </span>
          </span>
        ))}
      </div>
    </figure>
  );
}
