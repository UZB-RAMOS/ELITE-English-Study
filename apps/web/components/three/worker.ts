import type { News, Opening, Order, SceneName } from './remote';
import type { Stage } from './runtime';
import { drawsInSoftware } from './software';

const tell = (news: News) => self.postMessage(news);
const stages = new Map<number, Promise<Stage>>();
const live = new Set<number>();

const open = async (id: number, scene: SceneName, canvas: OffscreenCanvas, { density, ...opening }: Opening): Promise<Stage> => {
  const fail = () => tell({ id, type: 'failed' });
  // Without a graphics card the processor would draw every frame. The page shows a picture then, and the library is never loaded.
  const context = canvas.getContext('webgl2', { antialias: true, powerPreference: 'low-power', failIfMajorPerformanceCaveat: true });
  if (!context || drawsInSoftware(context)) throw new Error('No graphics card');
  canvas.addEventListener('webglcontextlost', fail);
  const options = { ...opening, density, onSlow: fail };
  if (scene === 'book') return (await import('./book')).openBook(canvas, options);
  if (scene === 'lesson') return (await import('./stage')).openLesson(canvas, options);
  if (scene === 'stairs') return (await import('./stairs')).openStairs(canvas, options);
  return (await import('./emblem')).openEmblem(canvas, options);
};

self.onmessage = async ({ data }: MessageEvent<Order>) => {
  const { id } = data;
  try {
    if (data.type === 'open') {
      stages.set(id, open(id, data.scene, data.canvas, data.opening));
      await stages.get(id);
      return;
    }
    const stage = await stages.get(id);
    if (!stage) return;
    (stage[data.name] as (...args: unknown[]) => void)(...data.args);
    if (data.name === 'dispose') {
      stages.delete(id);
      live.delete(id);
    } else if (data.name === 'show' && !live.has(id)) {
      live.add(id);
      requestAnimationFrame(() => tell({ id, type: 'live' }));
    }
  } catch {
    stages.delete(id);
    tell({ id, type: 'failed' });
  }
};
