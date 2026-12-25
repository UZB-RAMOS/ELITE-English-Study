import type { LucideIcon } from 'lucide-react';

/** An outline icon with a filled body. The body is a layer of its own under the lines: filled in one piece, a keyboard would lose its keys. */
export function Duo({ icon: Icon, className = 'size-6' }: { icon: LucideIcon; className?: string }) {
  return (
    <span className={`duo ${className}`} aria-hidden="true">
      <Icon />
      <Icon />
    </span>
  );
}
