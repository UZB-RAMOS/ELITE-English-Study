'use client';
import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import type { SceneName } from './remote';
import type { Paint, Stage } from './runtime';

interface Props {
  scene: SceneName;
  /** What the scene shows, from 1: the step of a lesson, the word above the book or the stair of the cap. */
  index?: number;
  /** Grows by one when something went well. The model turns around once. */
  cheer?: number;
  words?: string[];
  /** Written above the book instead of one of the `words`. */
  word?: string;
  /** What the reader of a screen reader hears instead of the model. */
  label: string;
  /** The same thing photographed. It is there from the first moment, and stays when the device cannot draw 3D or the reader saves traffic. */
  picture: string;
  /** On the first screen: the picture is loaded before others. */
  first?: boolean;
  zoom?: number;
  className?: string;
  onSeen?: (seen: boolean) => void;
}
const paintOf = (element: Element): Paint => {
  const style = getComputedStyle(element);
  const read = (name: string) => style.getPropertyValue(name).trim();
  return { ground: read('--tile'), ink: read('--on-tile'), deep: read('--tile-deep'), accent: read('--tile-accent') };
};
/** How much closer the camera of a scene comes in a wide tile (`wide` in runtime.ts). The picture grows by the same share, so it lies exactly under the model. */
const WIDE: Record<SceneName, number> = { book: 1, lesson: 1.16, stairs: 1.16, emblem: 1.16 };
/** The model appears over its picture; after that the picture is no longer needed. */
const HANDOVER = 900;
const thrifty = () => (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;
const still = () => document.documentElement.dataset.motion === 'reduce' || matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * A 3D model on a poster tile. It is drawn by a worker (worker.ts), which starts after the page is ready and only when the tile is near
 * the window, so the page neither loads the library nor waits for a frame. Dragging turns the model; touching it still scrolls the page up and down.
 */
export function ModelView({ scene, index = 1, cheer = 0, words, word, label, picture, first = false, zoom, className = '', onSeen }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const holder = useRef<HTMLDivElement>(null);
  const stage = useRef<Stage | null>(null);
  const [state, setState] = useState<'waiting' | 'live' | 'picture'>('waiting');
  const [covered, setCovered] = useState(true);
  const latest = useRef({ index, words, word, onSeen });
  useEffect(() => {
    latest.current = { index, words, word, onSeen };
    if (!stage.current || !box.current) return;
    stage.current.repaint(paintOf(box.current));
    if (word) stage.current.spell(word);
    else stage.current.show(index - 1);
  }, [index, words, word, onSeen]);
  useEffect(() => {
    if (cheer > 0) stage.current?.cheer();
  }, [cheer]);

  useEffect(() => {
    const [frame, place] = [box.current!, holder.current!];
    let [near, opening, gone] = [false, false, false];
    let handover: ReturnType<typeof setTimeout> | undefined;
    const close = () => {
      stage.current?.dispose();
      stage.current = null;
      place.replaceChildren();
    };
    const giveUp = () => {
      close();
      if (gone) return;
      clearTimeout(handover);
      setCovered(true);
      setState('picture');
    };
    const fit = () => stage.current?.resize(Math.max(1, frame.clientWidth), Math.max(1, frame.clientHeight));
    const open = async () => {
      if (opening) return;
      opening = true;
      if (thrifty() || !('transferControlToOffscreen' in HTMLCanvasElement.prototype)) return giveUp();
      try {
        const { openRemote } = await import('./remote');
        if (gone) return;
        const canvas = document.createElement('canvas');
        canvas.className = 'size-full';
        place.replaceChildren(canvas);
        const { words } = latest.current;
        const first = {
          paint: paintOf(frame),
          motion: !still(),
          density: devicePixelRatio,
          ...(zoom === undefined ? {} : { zoom }),
          ...(words && { words }),
        };
        stage.current = openRemote(canvas, scene, first, (news) => {
          if (news.type === 'failed') giveUp();
          else {
            setState('live');
            handover = setTimeout(() => setCovered(false), HANDOVER);
          }
        });
        fit();
        stage.current.show(latest.current.index - 1);
        stage.current.run(near);
      } catch {
        giveUp();
      }
    };
    const eye = new IntersectionObserver(
      ([entry]) => {
        near = entry!.isIntersecting;
        latest.current.onSeen?.(near);
        stage.current?.run(near);
        if (!near) return;
        // The page itself comes first.
        if (document.readyState === 'complete') void open();
        else addEventListener('load', () => void open(), { once: true });
      },
      { rootMargin: '25% 0px' },
    );
    eye.observe(frame);
    const size = new ResizeObserver(fit);
    size.observe(frame);
    return () => {
      gone = true;
      clearTimeout(handover);
      eye.disconnect();
      size.disconnect();
      close();
    };
  }, [scene, zoom]);

  const drag = useRef<{ x: number; y: number } | null>(null);
  return (
    <div
      ref={box}
      role="img"
      aria-label={label}
      className={`cursor-grab touch-pan-y select-none active:cursor-grabbing ${className}`}
      onPointerDown={(event) => {
        drag.current = { x: event.clientX, y: event.clientY };
        event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onPointerMove={(event) => {
        if (!drag.current) {
          if (event.pointerType !== 'mouse') return;
          const { left, top, width, height } = event.currentTarget.getBoundingClientRect();
          stage.current?.aim(((event.clientX - left) / width) * 2 - 1, ((event.clientY - top) / height) * 2 - 1);
          return;
        }
        stage.current?.turn(event.clientX - drag.current.x, event.clientY - drag.current.y);
        drag.current = { x: event.clientX, y: event.clientY };
      }}
      onPointerLeave={() => stage.current?.aim(0, 0)}
      onPointerUp={() => (drag.current = null)}
      onPointerCancel={() => (drag.current = null)}
    >
      {covered && (
        <span className="absolute inset-0 [container-type:size]">
          <span
            className={`absolute top-1/2 left-1/2 aspect-square -translate-1/2 transition-opacity delay-400 duration-300 ${state === 'live' ? 'opacity-0' : ''}`}
            style={{ width: `calc(min(100cqw, ${WIDE[scene] * 100}cqh) * ${zoom ?? 1})` }}
          >
            <Image
              src={picture}
              alt=""
              fill
              sizes="(min-width: 1024px) 40vw, 90vw"
              {...(first && { loading: 'eager', fetchPriority: 'high' })}
              draggable={false}
            />
          </span>
        </span>
      )}
      <div
        ref={holder}
        data-model={state}
        className={`absolute inset-0 transition-opacity duration-400 ${scene === 'emblem' ? '' : 'model-edge'} ${state === 'live' ? '' : 'opacity-0'}`}
      />
    </div>
  );
}
