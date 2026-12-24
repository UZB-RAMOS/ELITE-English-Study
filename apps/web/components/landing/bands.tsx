import { posterOf } from '@/lib/steps';

/** Rows of names that slide against each other while the page scrolls. Every name is parted from the next by the same small square. */
export function Bands({ rows }: { rows: string[][] }) {
  return (
    <div data-pass aria-hidden="true" className="space-y-1 overflow-clip mask-x-from-88% mask-x-to-100% py-10 sm:py-16">
      {rows.map((names, row) => (
        <div key={row} className="band flex items-center" style={{ '--from': row % 2 ? '-38%' : '0%', '--to': row % 2 ? '0%' : '-38%' } as React.CSSProperties}>
          {[...names, ...names].map((name, index) => (
            <span
              key={index}
              className={`flex items-center text-5xl font-bold tracking-[-0.05em] whitespace-nowrap sm:text-7xl lg:text-8xl ${row % 2 ? 'text-muted' : ''}`}
            >
              {name}
              <span className={`${posterOf((index % 5) + 1)} mx-5 size-4 shrink-0 sm:mx-8 sm:size-6`} />
            </span>
          ))}
        </div>
      ))}
    </div>
  );
}
