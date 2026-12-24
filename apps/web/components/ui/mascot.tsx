'use client';
import Image from 'next/image';
import { useState } from 'react';

type Pose = 'happy' | 'wave' | 'cheer' | 'thinking' | 'sad' | 'sleep';

/** The fox. It moves for four seconds and then stands still. Readers who asked for less motion only get the still picture (`.mascot-live`). */
export function Mascot({ pose, className = 'size-24' }: { pose: Pose; className?: string }) {
  const [live, setLive] = useState(false);
  return (
    <span className={`relative block shrink-0 ${className}`}>
      <Image src={`/mascot/fox-${pose}.webp`} alt="" width={200} height={200} className={`size-full object-contain ${live ? 'mascot-still' : ''}`} />
      {/* eslint-disable-next-line @next/next/no-img-element -- the image service would drop the movement */}
      <img
        // The browser may have it before the script is there.
        ref={(picture) => {
          if (picture?.complete && picture.naturalWidth) setLive(true);
        }}
        src={`/mascot/fox-${pose}-loop.webp`}
        onLoad={() => setLive(true)}
        alt=""
        width={320}
        height={320}
        loading="lazy"
        className="mascot-live absolute inset-0 size-full object-contain"
      />
    </span>
  );
}
