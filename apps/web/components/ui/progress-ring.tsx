/** How much of the course is done, with a knob at the current place. */
export function ProgressRing({ percent }: { percent: number }) {
  const radius = 34;
  const length = 2 * Math.PI * radius;
  const angle = (percent / 100) * 2 * Math.PI - Math.PI / 2;
  return (
    <span className="relative grid size-24 shrink-0 place-items-center">
      <svg viewBox="0 0 80 80" className="absolute inset-0" aria-hidden="true">
        <circle cx="40" cy="40" r={radius} fill="none" stroke="var(--border-strong)" strokeWidth="6" opacity=".35" />
        <circle
          cx="40"
          cy="40"
          r={radius}
          fill="none"
          stroke="var(--primary)"
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={`${(percent / 100) * length} ${length}`}
          transform="rotate(-90 40 40)"
        />
        <circle cx={40 + radius * Math.cos(angle)} cy={40 + radius * Math.sin(angle)} r="6" fill="var(--sun)" stroke="var(--surface)" strokeWidth="2.5" />
      </svg>
      <span className="text-lg font-bold tabular-nums">{percent}%</span>
    </span>
  );
}
