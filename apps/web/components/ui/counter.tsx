'use client';
import { formatNumber } from '@voyage/shared';
import { useEffect, useRef, useState } from 'react';

const calm = () => document.documentElement.dataset.motion === 'reduce' || window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** A number that counts up to its new value after a reward. It jumps at once when the reader asked for less motion. */
export function Counter({ value }: { value: number }) {
  const [shown, setShown] = useState(value);
  const previous = useRef(value);
  useEffect(() => {
    const from = previous.current;
    previous.current = value;
    if (from === value) return;
    const started = performance.now();
    const length = calm() ? 0 : 600;
    let frame = requestAnimationFrame(function step(now) {
      const part = length ? Math.min(1, (now - started) / length) : 1;
      setShown(Math.round(from + (value - from) * (1 - (1 - part) ** 3)));
      if (part < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return <span className="tabular-nums">{formatNumber(shown)}</span>;
}
