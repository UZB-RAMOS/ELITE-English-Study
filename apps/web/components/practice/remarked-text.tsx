import type { Remark } from '@voyage/db';

/** The text with numbered marks; the notes follow below with the same numbers. Remarks that overlap are cut at the earlier one. */
export function RemarkedText({ text, remarks }: { text: string; remarks: Remark[] }) {
  const sorted = remarks.toSorted((a, b) => a.from - b.from);
  const parts: React.ReactNode[] = [];
  let at = 0;
  sorted.forEach(({ from, to }, index) => {
    const start = Math.max(at, from);
    if (to <= start) return;
    parts.push(text.slice(at, start));
    parts.push(
      <mark key={index} className="bg-sun/30 text-text decoration-stamp underline decoration-2 underline-offset-4">
        {text.slice(start, to)}
        <sup className="font-bold">{index + 1}</sup>
      </mark>,
    );
    at = to;
  });
  parts.push(text.slice(at));
  return (
    <div className="space-y-3">
      <p lang="en" className="leading-relaxed break-words whitespace-pre-wrap">
        {parts}
      </p>
      {sorted.length > 0 && (
        <ol className="list-decimal space-y-1 pl-5">
          {sorted.map(({ from, note }, index) => (
            <li key={`${from}-${index}`}>{note}</li>
          ))}
        </ol>
      )}
    </div>
  );
}
