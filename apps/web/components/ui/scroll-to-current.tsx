'use client';
import { usePathname, useSearchParams } from 'next/navigation';
import { useEffect, useRef } from 'react';

/** A long row of tabs scrolls sideways on a phone; this keeps the open tab in view. */
export function ScrollToCurrent() {
  const mark = useRef<HTMLSpanElement>(null);
  const address = `${usePathname()}?${useSearchParams()}`;
  useEffect(() => {
    const row = mark.current?.parentElement;
    const tab = row?.querySelector<HTMLElement>('[aria-current="page"]');
    if (row && tab) row.scrollLeft += tab.getBoundingClientRect().left - row.getBoundingClientRect().left - (row.clientWidth - tab.offsetWidth) / 2;
  }, [address]);
  return <span ref={mark} hidden />;
}
