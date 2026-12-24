import { DEFAULT_LOADOUT, equip, type Loadout } from '@voyage/shared';
import Image from 'next/image';
import { Hero } from '@/components/hero/hero';

/** Hero items are tried on the reader's own hero; everything else has its own picture or an uploaded photo. */
export function ProductArt({ kind, art, loadout = DEFAULT_LOADOUT, className = '' }: { kind: string; art: string; loadout?: Loadout; className?: string }) {
  if (kind === 'HERO_ITEM') {
    const worn = [loadout.characterSku, loadout.frameSku, loadout.backgroundSku, ...loadout.outfitSkus].includes(art);
    return <Hero loadout={worn ? loadout : equip(loadout, art)} className={`rounded-control ${className}`} />;
  }
  if (art.startsWith('/api/files/'))
    // eslint-disable-next-line @next/next/no-img-element -- private uploads are already resized and need the session cookie
    return <img src={art} alt="" className={`rounded-control aspect-square object-cover ${className}`} />;
  return (
    <Image
      src={`/shop/${art}.webp`}
      alt=""
      width={400}
      height={400}
      sizes="(min-width: 768px) 15rem, 45vw"
      className={`rounded-control aspect-square object-contain ${className}`}
    />
  );
}
