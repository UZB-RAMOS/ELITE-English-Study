import type { Paint, Stage } from './runtime';

export type SceneName = 'book' | 'lesson' | 'stairs' | 'emblem';
/** What a scene has to know before its first frame. Travels to the worker, so there are no functions in it. */
export interface Opening {
  paint: Paint;
  motion: boolean;
  zoom?: number;
  words?: string[];
  /** Pixels of the screen for one CSS pixel. A worker cannot ask for it. */
  density: number;
}
export type Order = { id: number } & (
  | { type: 'open'; scene: SceneName; canvas: OffscreenCanvas; opening: Opening }
  | { [Name in keyof Stage]: { type: 'call'; name: Name; args: Parameters<Stage[Name]> } }[keyof Stage]
);
export type News = { id: number } & ({ type: 'live' } | { type: 'failed' });

let worker: Worker | null = null;
let last = 0;
const listeners = new Map<number, (news: News) => void>();

/** One worker draws all scenes of the site and stays warm between pages. */
const start = () => {
  const next = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
  next.onmessage = ({ data }: MessageEvent<News>) => listeners.get(data.id)?.(data);
  next.onerror = () => {
    worker = null;
    for (const [id, listen] of listeners) listen({ id, type: 'failed' });
  };
  return next;
};

/** Runs a scene outside of the page's own thread: whatever the model costs, scrolling and typing stay quick. */
export const openRemote = (canvas: HTMLCanvasElement, scene: SceneName, opening: Opening, listen: (news: News) => void): Stage => {
  const desk = (worker ??= start());
  const id = ++last;
  listeners.set(id, listen);
  const surface = canvas.transferControlToOffscreen();
  const send = (order: Order) => desk.postMessage(order, order.type === 'open' ? [order.canvas] : []);
  send({ id, type: 'open', scene, canvas: surface, opening });
  return {
    show: (...args) => send({ id, type: 'call', name: 'show', args }),
    repaint: (...args) => send({ id, type: 'call', name: 'repaint', args }),
    resize: (...args) => send({ id, type: 'call', name: 'resize', args }),
    run: (...args) => send({ id, type: 'call', name: 'run', args }),
    turn: (...args) => send({ id, type: 'call', name: 'turn', args }),
    aim: (...args) => send({ id, type: 'call', name: 'aim', args }),
    spell: (...args) => send({ id, type: 'call', name: 'spell', args }),
    cheer: (...args) => send({ id, type: 'call', name: 'cheer', args }),
    dispose: () => {
      listeners.delete(id);
      send({ id, type: 'call', name: 'dispose', args: [] });
    },
  };
};
