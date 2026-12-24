export type EmptyArt = 'no-lessons' | 'no-homework' | 'no-results' | 'offline' | '404' | '500';

/** Empty state: one picture, one sentence and at most one action. */
export function Empty({ text, art = 'no-results', children }: { text: string; art?: EmptyArt; children?: React.ReactNode }) {
  return (
    <div className="card flex flex-col items-center gap-4 py-8 text-center">
      {/* eslint-disable-next-line @next/next/no-img-element -- the picture is already small */}
      <img src={`/empty/${art}.webp`} alt="" width={240} height={180} loading="lazy" className="h-auto w-52 max-w-full" />
      <p className="max-w-prose font-medium">{text}</p>
      {children}
    </div>
  );
}
