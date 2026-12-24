'use client';

/** The last few browser errors, attached to a bug report that the student sends. They never leave the page otherwise. */
export const recentErrors: string[] = [];
export const rememberError = (message: string): void => {
  recentErrors.push(message.slice(0, 200));
  recentErrors.splice(0, recentErrors.length - 5);
};

/** Chrome offers installation through this event; other browsers never send it. */
export interface InstallEvent extends Event {
  prompt: () => Promise<{ outcome: 'accepted' | 'dismissed' }>;
}
let offer: InstallEvent | null = null;
const listeners = new Set<() => void>();
export const setInstallOffer = (event: InstallEvent | null): void => {
  offer = event;
  for (const notify of listeners) notify();
};
export const installStore = {
  subscribe: (notify: () => void) => {
    listeners.add(notify);
    return () => {
      listeners.delete(notify);
    };
  },
  read: () => offer,
};
