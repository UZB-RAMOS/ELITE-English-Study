'use client';
import { usePathname } from 'next/navigation';
import { useEffect } from 'react';

/** Later stages of one screen do not wait longer than this many turns. */
const MAX_ORDER = 5;
let wentBack = 0;
if (typeof window !== 'undefined') window.addEventListener('popstate', () => (wentBack = Date.now()));

const reveal = (stage: HTMLElement, mode: 'go' | 'now', order = 0) => {
  stage.style.setProperty('--order', String(Math.min(order, MAX_ORDER)));
  stage.dataset.in = mode;
};
const calm = () => document.documentElement.dataset.motion === 'reduce' || matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * One conductor for the page. A [data-cue] stage gets data-in when it comes into view, and stages that appear together take turns
 * from the top down. What the reader already passed, and a page reached with the back button, is simply there.
 * [data-pass] elements receive --p, their way through the window from 0 (below) to 1 (above).
 */
export function Cues() {
  const path = usePathname();
  useEffect(() => {
    const stages = [...document.querySelectorAll<HTMLElement>('[data-cue]:not([data-in])')];
    const passing = calm() ? [] : [...document.querySelectorAll<HTMLElement>('[data-pass]')];
    let frame = 0;
    const measure = () => {
      frame = 0;
      for (const element of passing) {
        const { top, height } = element.getBoundingClientRect();
        const p = Math.min(1, Math.max(0, (innerHeight - top) / (innerHeight + height)));
        element.style.setProperty('--p', p.toFixed(3));
      }
    };
    const schedule = () => {
      frame ||= requestAnimationFrame(measure);
    };
    measure();
    if (passing.length) {
      addEventListener('scroll', schedule, { passive: true });
      addEventListener('resize', schedule);
    }
    const back = Date.now() - wentBack < 1_000;
    if (back) stages.forEach((stage) => reveal(stage, 'now'));
    // The upper edge lies far away on purpose: a stage that was skipped also counts as seen.
    const observer = new IntersectionObserver(
      (entries) => {
        const arrived = entries.filter((entry) => entry.isIntersecting);
        for (const { target } of arrived) observer.unobserve(target);
        const [passed, coming] = [
          arrived.filter((entry) => entry.boundingClientRect.bottom < 0),
          arrived.filter((entry) => entry.boundingClientRect.bottom >= 0),
        ];
        for (const { target } of passed) reveal(target as HTMLElement, 'now');
        coming
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top || a.boundingClientRect.left - b.boundingClientRect.left)
          .forEach(({ target }, order) => reveal(target as HTMLElement, 'go', order));
      },
      { rootMargin: '1000000px 0px -48px 0px' },
    );
    if (!back) stages.forEach((stage) => observer.observe(stage));
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      removeEventListener('scroll', schedule);
      removeEventListener('resize', schedule);
    };
  }, [path]);
  return null;
}
