import type { Loadout } from '@voyage/shared';
import { FRAMES } from '@/art/frames';
import { heroLayers } from '@/lib/hero-layers';

/** The hero as a stack of photographs: background, figure and one layer per garment. They are made once, so the image service has nothing to do. */
const Layers = ({ loadout, sizes }: { loadout: Loadout; sizes?: string }) =>
  heroLayers(loadout).map((layer) => (
    // eslint-disable-next-line @next/next/no-img-element -- both sizes already exist as files
    <img
      key={layer}
      src={`${layer}-s.webp`}
      {...(sizes && { srcSet: `${layer}-s.webp 240w, ${layer}.webp 600w`, sizes })}
      alt=""
      width={240}
      height={288}
      loading="lazy"
      decoding="async"
      className="absolute inset-0 size-full max-w-none"
    />
  ));

/** The student's hero from head to foot. Without a label it is decorative. `sizes` says how wide it is on the page. */
export function Hero({ loadout, label, sizes = '12rem', className = '' }: { loadout: Loadout; label?: string; sizes?: string; className?: string }) {
  return (
    <span className={`relative block aspect-[5/6] overflow-hidden ${className}`} {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}>
      <Layers loadout={loadout} sizes={sizes} />
    </span>
  );
}

/** Face and shoulders of the hero in the student's frame. */
export function Avatar({ loadout, className = 'size-10' }: { loadout: Loadout; className?: string }) {
  const frame = FRAMES[loadout.frameSku];
  return (
    <span className={`rounded-control relative block shrink-0 overflow-hidden ${className}`} aria-hidden="true">
      <span className="absolute top-[-14%] left-[-19%] block aspect-[5/6] w-[138%]">
        <Layers loadout={loadout} />
      </span>
      {frame && <svg viewBox="0 0 100 100" className="absolute inset-0 size-full" dangerouslySetInnerHTML={{ __html: frame }} />}
    </span>
  );
}
