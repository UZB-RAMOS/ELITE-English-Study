'use client';
import type { LucideIcon } from 'lucide-react';
import { useLinkStatus } from 'next/link';
import { Duo } from '@/components/ui/duo';

/** The icon pulses from the tap until the next page arrives. */
export function LinkIcon({ icon, className }: { icon: LucideIcon; className: string }) {
  return <Duo icon={icon} className={`${className} ${useLinkStatus().pending ? 'animate-pulse' : ''}`} />;
}
/** The choice between a full menu and a narrow one survives the visit. */
export const saveRail = (rail: boolean) => {
  document.cookie = `rail=${rail ? 1 : 0}; path=/; max-age=31536000; samesite=lax`;
};
