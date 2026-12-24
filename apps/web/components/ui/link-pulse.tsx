'use client';
import { useLinkStatus } from 'next/link';

/** Pulses what it holds from the tap until the next page arrives. Use inside a Link. */
export function LinkPulse({ children }: { children: React.ReactNode }) {
  return <span className={`inline-flex items-center gap-1 ${useLinkStatus().pending ? 'animate-pulse' : ''}`}>{children}</span>;
}
