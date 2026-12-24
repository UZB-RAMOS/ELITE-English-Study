import { existsSync } from 'node:fs';
import path from 'node:path';
import { DEFAULT_LOADOUT, HERO_ITEMS } from '@voyage/shared';
import { describe, expect, it } from 'vitest';
import { heroLayers } from './hero-layers';

const of = (slot: string) => HERO_ITEMS.filter((item) => item.slot === slot).map((item) => item.sku);

describe('hero layers', () => {
  it('puts a cape behind the coat and its collar over it', () => {
    const layers = heroLayers({ ...DEFAULT_LOADOUT, outfitSkus: ['fit-cap', 'fit-jacket', 'fit-cape', 'fit-book', 'fit-glasses'] });
    expect(layers.map((layer) => layer.split('/').at(-1))).toEqual(['sunset', 'plain', 'cape', 'jacket', 'cape-front', 'glasses', 'cap', 'book']);
  });

  it('falls back to the fox when an item is unknown', () => {
    expect(heroLayers({ ...DEFAULT_LOADOUT, characterSku: '../secret', backgroundSku: 'fit-cap', outfitSkus: ['nothing'] })).toEqual([
      '/hero/bg/sunset',
      '/hero/fox/plain',
    ]);
  });

  it('has a picture for every hero, garment and background', () => {
    const missing = of('CHARACTER').flatMap((characterSku) =>
      of('BACKGROUND').flatMap((backgroundSku) =>
        of('OUTFIT').flatMap((sku) =>
          heroLayers({ ...DEFAULT_LOADOUT, characterSku, backgroundSku, outfitSkus: [sku] })
            .flatMap((layer) => [`${layer}.webp`, `${layer}-s.webp`])
            .filter((file) => !existsSync(path.resolve(import.meta.dirname, `../public${file}`))),
        ),
      ),
    );
    expect([...new Set(missing)]).toEqual([]);
  });
});
