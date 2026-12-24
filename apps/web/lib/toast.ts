'use client';

export interface Toast {
  id: number;
  text: string;
  kind: 'good' | 'bad';
}
let list: Toast[] = [];
let last = 0;
const listeners = new Set<() => void>();
const set = (next: Toast[]) => {
  list = next;
  for (const notify of listeners) notify();
};
export const dismissToast = (id: number): void => set(list.filter((item) => item.id !== id));
/** A short message at the edge of the screen. At most three at a time; they leave by themselves. */
export const toast = (text: string, kind: Toast['kind'] = 'good'): void => {
  last += 1;
  const id = last;
  set([...list.slice(-2), { id, text, kind }]);
  setTimeout(() => dismissToast(id), 6_000);
};
export const toastStore = {
  subscribe: (notify: () => void) => {
    listeners.add(notify);
    return () => {
      listeners.delete(notify);
    };
  },
  read: () => list,
};
