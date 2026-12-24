/**
 * Last part of `pnpm art:3d` and all of `pnpm art`: puts the pictures under the file names of docs/ASSETS.md.
 * The logo is drawn here. Everything else was photographed by Blender (scripts/blender) and waits in .data/blender/out;
 * without that folder the pictures of the repository stay as they are.
 * A picture that the school replaced is recognised by its hash and is never overwritten.
 */
import { createHash } from 'node:crypto';
import { existsSync, writeFileSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { ACHIEVEMENTS, HERO_ITEMS, STYLE_ITEMS } from '@voyage/shared';
import sharp from 'sharp';
import { garment } from './art/clothes.ts';
import { FAVICON, icon, LOGO_FULL, LOGO_WORDS, MARK } from './art/logo.ts';
import { CERTIFICATE, OG } from './art/prints.ts';

const root = path.resolve(import.meta.dirname, '..');
const manifestFile = path.join(import.meta.dirname, 'art/manifest.json');
const known: Record<string, string> = JSON.parse(await readFile(manifestFile, 'utf8').catch(() => '{}'));
const hash = (data: Buffer) => createHash('sha256').update(data).digest('hex').slice(0, 16);
const kept: string[] = [];
/** Writes the hashes down, also after a failure: otherwise the next run would take the new pictures for somebody else's. */
const remember = () => {
  // Pictures that the site no longer has are forgotten.
  for (const file of Object.keys(known)) if (!existsSync(path.join(root, file))) delete known[file];
  writeFileSync(manifestFile, `${JSON.stringify(Object.fromEntries(Object.entries(known).sort()), null, 2)}\n`);
};
process.on('uncaughtExceptionMonitor', remember);

const save = async (file: string, data: Buffer) => {
  const target = path.join(root, file);
  const now = await readFile(target).catch(() => null);
  if (now && hash(now) !== known[file]) return void kept.push(file);
  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(target, data);
  known[file] = hash(data);
};
const png = (file: string, drawing: string, width: number) =>
  sharp(Buffer.from(drawing))
    .resize(width, width)
    .png({ compressionLevel: 9, palette: true, quality: 92 })
    .toBuffer()
    .then((data) => save(file, data));
const text = (file: string, drawing: string) => save(file, Buffer.from(`${drawing}\n`));

await Promise.all([
  text('public/brand/logo-mark.svg', MARK),
  text('public/brand/logo-full.svg', LOGO_FULL),
  text('public/brand/logo-words.svg', LOGO_WORDS),
  text('app/icon.svg', FAVICON),
  png('public/brand/icon-192.png', icon(440, 88), 192),
  png('public/brand/icon-512.png', icon(440, 88), 512),
  png('public/brand/icon-maskable-512.png', icon(360, 0), 512),
  png('app/apple-icon.png', icon(420, 0), 180),
]);

const shots = path.resolve(root, '../../.data/blender/out');
const shot = (name: string) => path.join(shots, `${name}.png`);
const webp = async (file: string, source: string | Buffer, width: number, height = width, quality = 86) =>
  save(file, await sharp(source).resize(width, height).webp({ quality, alphaQuality: 90, effort: 6 }).toBuffer());

/** The hero wears photographs: the figure and one layer per garment, each large for the profile and small for lists. */
const dress = async (who: string) => {
  const layer = async (name: string, source: string | Buffer) => {
    await webp(`public/hero/${who}/${name}.webp`, source, 600, 720, 84);
    await webp(`public/hero/${who}/${name}-s.webp`, source, 240, 288, 84);
  };
  const folder = `hero/${who}`;
  await layer('plain', shot(`${folder}/plain`));
  for (const { sku, slot } of HERO_ITEMS) {
    if (slot !== 'OUTFIT') continue;
    const name = sku.slice(4);
    // A hat or a coat that hides a raised part of the hero has a bare picture of its own.
    const bare = [`${folder}/${name}-bare`, `${folder}/bare`].map(shot).find((file) => existsSync(file))!;
    await layer(name, await garment(bare, shot(`${folder}/${name}-both`), shot(`${folder}/${name}-only`)));
    // Straps and collars lie over a coat, the rest of the garment behind it.
    if (existsSync(shot(`${folder}/${name}-front`))) await layer(`${name}-front`, shot(`${folder}/${name}-front`));
  }
};
/**
 * The shadow on the ground is wider than some pictures. Cut by the edge it would show as a line on a coloured tile, so it fades out
 * before. Only pure shadow is touched: black that lets the ground through.
 */
const faded = async (name: string): Promise<Buffer> => {
  const { data, info } = await sharp(shot(name)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width, height } = info;
  const ease = (distance: number, size: number) => {
    const share = Math.min(1, distance / (size * 0.16));
    return share * share * (3 - 2 * share);
  };
  for (let y = 0; y < height; y++) {
    const row = ease(height - 1 - y, height);
    for (let x = 0; x < width; x++) {
      const at = (y * width + x) * 4;
      if (data[at + 3] === 255 || Math.max(data[at]!, data[at + 1]!, data[at + 2]!) > 8) continue;
      data[at + 3] = Math.round(data[at + 3]! * row * ease(Math.min(x, width - 1 - x), width));
    }
  }
  return sharp(data, { raw: { width, height, channels: 4 } })
    .png()
    .toBuffer();
};
const POSES = ['happy', 'wave', 'cheer', 'thinking', 'sad', 'sleep'];
const [FRAMES, FIRST, SIZE] = [32, 4, 320];
/** Two seconds, played twice. The first frame is the still picture, so nobody sees the change from one to the other. */
const film = async (pose: string) => {
  const names = Array.from({ length: FRAMES }, (_, index) => `loops/${pose}/${String((index + FIRST) % FRAMES).padStart(2, '0')}`);
  const frames = await Promise.all(
    names.map(async (name) =>
      sharp(await faded(name))
        .resize(SIZE, SIZE)
        .png()
        .toBuffer(),
    ),
  );
  const data = await sharp(frames, { join: { animated: true } })
    .webp({ quality: 68, alphaQuality: 50, effort: 6, loop: 2, delay: frames.map((_, index) => (index % 2 ? 63 : 62)) })
    .toBuffer();
  await save(`public/mascot/fox-${pose}-loop.webp`, data);
};
const share = async () => {
  const book = await sharp(await faded('models/book'))
    .resize(560, 560)
    .toBuffer();
  await save(
    'public/brand/og-image.png',
    await sharp(Buffer.from(OG))
      .composite([{ input: book, left: 611, top: 36 }])
      .png({ compressionLevel: 9 })
      .toBuffer(),
  );
};
const certificate = async () => {
  const [medal, fox] = await Promise.all([
    sharp(shot('badges/badge-contest-entry')).resize(430).toBuffer(),
    sharp(await faded('mascot/fox-cheer'))
      .resize(640)
      .toBuffer(),
  ]);
  const sheet = sharp(Buffer.from(CERTIFICATE)).composite([
    { input: medal, left: 330, top: 1760 },
    { input: fox, left: 2640, top: 1690 },
  ]);
  await save('public/certificates/template.png', await sheet.flatten({ background: '#ffffff' }).png({ compressionLevel: 9 }).toBuffer());
};

if (existsSync(shots)) {
  const tasks: (() => Promise<void>)[] = [
    share,
    certificate,
    ...['book', 'book-oops', 'stairs', 'emblem'].map((name) => async () => webp(`public/brand/${name}.webp`, await faded(`models/${name}`), 1000)),
    ...Array.from({ length: 10 }, (_, index) => `step-${String(index + 1).padStart(2, '0')}`).map(
      (name) => async () => webp(`public/steps/${name}.webp`, await faded(`models/${name}`), 1200),
    ),
    ...'kids a1 a2 b1 b2 c1 speaking grammar vocabulary'
      .split(' ')
      .map((name) => () => webp(`public/courses/${name}.webp`, shot(`courses/${name}`), 1280, 720)),
    ...'hangman live-quiz sentence-builder spelling-bee word-guess word-match'
      .split(' ')
      .map((name) => () => webp(`public/games/${name}.webp`, shot(`games/${name}`), 800, 500)),
    ...'no-lessons no-homework no-results offline 404 500'
      .split(' ')
      .map((name) => async () => webp(`public/empty/${name}.webp`, await faded(`empty/${name}`), 640, 480)),
    ...ACHIEVEMENTS.map(
      ({ key }) =>
        () =>
          webp(`public/badges/badge-${key}.webp`, shot(`badges/badge-${key}`), 512),
    ),
    ...[...STYLE_ITEMS.map(({ sku }) => sku), 'streak-shield'].map((sku) => () => webp(`public/shop/${sku}.webp`, shot(`shop/${sku}`), 800)),
    ...POSES.flatMap((pose) => [async () => webp(`public/mascot/fox-${pose}.webp`, await faded(`mascot/fox-${pose}`), 720), () => film(pose)]),
    ...HERO_ITEMS.filter(({ slot }) => slot === 'CHARACTER').map(
      ({ sku }) =>
        () =>
          dress(sku.slice(5)),
    ),
    ...HERO_ITEMS.filter(({ slot }) => slot === 'BACKGROUND').flatMap(({ sku }) => {
      const name = sku.slice(3);
      return [
        () => webp(`public/hero/bg/${name}.webp`, shot(`hero/backgrounds/${name}`), 600, 720, 80),
        () => webp(`public/hero/bg/${name}-s.webp`, shot(`hero/backgrounds/${name}`), 240, 288, 80),
      ];
    }),
  ];
  // Six at a time: more only makes the disk and the memory wait for each other.
  await Promise.all(
    Array.from({ length: 6 }, async () => {
      for (let task = tasks.shift(); task; task = tasks.shift()) await task();
    }),
  );
}
remember();
console.log(`${Object.keys(known).length} pictures are ready${kept.length ? `, ${kept.length} of yours were kept: ${kept.join(', ')}` : ''}`);
