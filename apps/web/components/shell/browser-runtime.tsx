'use client';
import { usePathname } from 'next/navigation';
import { useEffect } from 'react';
import { rememberError, setInstallOffer, type InstallEvent } from '@/lib/browser-state';

/** Addresses of the old single-page site (`#/shop`). Old bookmarks and links in messages keep working. */
const OLD: Record<string, string> = {
  home: '/dashboard',
  dashboard: '/dashboard',
  courses: '/courses',
  course: '/courses',
  lesson: '/courses',
  homework: '/work',
  portfolio: '/work',
  practice: '/practice',
  battle: '/battle',
  typing: '/typing',
  play: '/games',
  games: '/games',
  rating: '/leaderboard',
  leaderboard: '/leaderboard',
  shop: '/shop',
  blog: '/blog',
  hackathon: '/contests',
  contests: '/contests',
  events: '/events',
  payment: '/payments',
  payments: '/payments',
  premium: '/payments?tab=premium',
  profile: '/profile',
  attendance: '/attendance',
  settings: '/settings',
  login: '/login',
};
const oldAddress = () => {
  const [, section] = /^#\/([a-z-]*)/.exec(location.hash) ?? [];
  return section === undefined ? null : (OLD[section] ?? '/dashboard');
};

/** Page-wide listeners: the service worker, the installation offer, old addresses and recent errors for reports. Draws nothing. */
export function BrowserRuntime() {
  const path = usePathname();
  useEffect(() => {
    const follow = () => {
      const target = oldAddress();
      if (target) location.replace(target);
    };
    follow();
    window.addEventListener('hashchange', follow);
    return () => window.removeEventListener('hashchange', follow);
  }, [path]);
  useEffect(() => {
    const onError = (event: ErrorEvent) => rememberError(event.message);
    const onRejection = (event: PromiseRejectionEvent) => rememberError(String(event.reason instanceof Error ? event.reason.message : event.reason));
    const onOffer = (event: Event) => {
      event.preventDefault();
      setInstallOffer(event as InstallEvent);
    };
    const onInstalled = () => setInstallOffer(null);
    window.addEventListener('error', onError);
    window.addEventListener('unhandledrejection', onRejection);
    window.addEventListener('beforeinstallprompt', onOffer);
    window.addEventListener('appinstalled', onInstalled);
    // Without it the site works the same, only the offline page is missing.
    if (process.env.NODE_ENV === 'production' && 'serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => undefined);
    return () => {
      window.removeEventListener('error', onError);
      window.removeEventListener('unhandledrejection', onRejection);
      window.removeEventListener('beforeinstallprompt', onOffer);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);
  return null;
}
