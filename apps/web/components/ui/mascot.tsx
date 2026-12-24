'use client';
import Image from 'next/image';
import { useEffect, useState } from 'react';

type Pose = 'happy' | 'wave' | 'cheer' | 'thinking' | 'sad' | 'sleep';

interface Props {
  pose: Pose;
  /** On the first screen: the still picture is loaded before others. */
  first?: boolean;
  className?: string;
}
/**
 * The fox. It moves for four seconds and then stands still. The moving picture is heavy, so it is fetched only when the page is complete.
 * Readers who asked for less motion only get the still one (`.mascot-live`).
 */
export function Mascot({ pose, first = false, className = 'size-24' }: Props) {
  const [awake, setAwake] = useState(false);
  const [live, setLive] = useState(false);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const wake = () => (timer = setTimeout(() => setAwake(true), 200));
    if (document.readyState === 'complete') wake();
    else addEventListener('load', wake, { once: true });
    return () => {
      clearTimeout(timer);
      removeEventListener('load', wake);
    };
  }, []);
  return (
    <span className={`relative block shrink-0 ${className}`}>
      <Image
        src={`/mascot/fox-${pose}.webp`}
        alt=""
        width={200}
        height={200}
        {...(first && { loading: 'eager', fetchPriority: 'high' })}
        className={`size-full object-contain ${live ? 'mascot-still' : ''}`}
      />
      {awake && (
        // eslint-disable-next-line @next/next/no-img-element -- the image service would drop the movement
        <img
          src={`/mascot/fox-${pose}-loop.webp`}
          onLoad={() => setLive(true)}
          alt=""
          width={320}
          height={320}
          loading="lazy"
          className="mascot-live absolute inset-0 size-full object-contain"
        />
      )}
    </span>
  );
}
