/**
 * First part of `pnpm art:3d`: writes everything that Blender needs into .data/blender.
 * The models of the site leave the browser as .glb files, so a picture and its live model are the same thing.
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { inflateSync } from 'node:zlib';
import { chromium } from '@playwright/test';
import { build } from 'esbuild';
import sharp from 'sharp';
import { posterOf, STEP_NUMBERS } from '../../lib/steps.ts';
import { ICONS, iconMask } from '../art/icons.ts';

const root = path.resolve(import.meta.dirname, '../..');
const target = path.resolve(root, '../../.data/blender');
await Promise.all(['models', 'masks', 'out'].map((folder) => mkdir(path.join(target, folder), { recursive: true })));

/** The poster colours live in the stylesheet only. */
const css = await readFile(path.join(root, 'styles/themes.css'), 'utf8');
const posters = Object.fromEntries(
  [...css.matchAll(/\.(poster-\w+)\s*\{([^}]*)\}/g)].map(([, name, body]) => {
    const read = (key: string) => body!.match(new RegExp(`--${key}:\\s*(#\\w+)`))![1]!;
    return [name!, { ground: read('tile'), ink: read('on-tile'), deep: read('tile-deep'), accent: read('tile-accent') }];
  }),
);

const bundle = await build({
  stdin: {
    contents: `${['book', 'stage', 'stairs', 'emblem'].map((file) => `export * from './components/three/${file}.ts';`).join('\n')}
export { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';`,
    resolveDir: root,
  },
  bundle: true,
  format: 'iife',
  globalName: 'scenes',
  write: false,
  minify: true,
  alias: { '@': root },
});
const browser = await chromium
  .launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] })
  .catch(() => chromium.launch());
const page = await browser.newPage();
await page.addScriptTag({ content: bundle.outputFiles[0]!.text });
const jobs: [name: string, kind: 'openLesson' | 'openBook' | 'openStairs' | 'openEmblem', index: number, poster: string, words?: string[]][] = [
  ...STEP_NUMBERS.map((step): [string, 'openLesson', number, string] => [`step-${String(step).padStart(2, '0')}`, 'openLesson', step - 1, posterOf(step)]),
  ['book', 'openBook', 0, 'poster-ink'],
  ['book-oops', 'openBook', 0, 'poster-bronze', ['OOPS']],
  ['stairs', 'openStairs', 1, 'poster-bronze'],
  ['emblem', 'openEmblem', 0, 'poster-ink'],
];
const cameras: Record<string, unknown> = {};
for (const [name, kind, index, poster, words] of jobs) {
  const { data, camera } = await page.evaluate(
    async ({ kind, index, paint, words }) => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any -- the bundle is only known at run time
      const scenes = (globalThis as any).scenes;
      const held: { scene?: any; camera?: any } = {}; // eslint-disable-line @typescript-eslint/no-explicit-any
      const stage = scenes[kind](document.createElement('canvas'), {
        paint,
        motion: false,
        still: true,
        ...(words && { words }),
        inspect: (scene: unknown, camera: unknown) => Object.assign(held, { scene, camera }),
      });
      stage.resize(600, 600);
      stage.show(index);
      held.scene.updateMatrixWorld(true);
      const models = held.scene.children.filter((child: { type: string }) => child.type === 'Group');
      const file: ArrayBuffer = await new scenes.GLTFExporter().parseAsync(models, { binary: true, onlyVisible: true });
      const bytes = new Uint8Array(file);
      let text = '';
      for (let at = 0; at < bytes.length; at += 0x8000) text += String.fromCharCode(...bytes.subarray(at, at + 0x8000));
      const { fov, position } = held.camera;
      const floor = held.scene.children.find((child: { type: string }) => child.type === 'Mesh');
      const result = { data: btoa(text), camera: { fov, position: position.toArray(), floor: floor?.position.y ?? null } };
      stage.dispose();
      return result;
    },
    { kind, index, paint: posters[poster]!, words },
  );
  await writeFile(path.join(target, `models/${name}.glb`), Buffer.from(data, 'base64'));
  cameras[name] = { ...camera, paint: posters[poster]! };
}
await browser.close();
await writeFile(path.join(target, 'models/cameras.json'), JSON.stringify(cameras, null, 2));

/** Blender reads .ttf, the package of the site's typeface holds .woff: the same tables, each of them packed. */
const unpack = (woff: Buffer): Buffer => {
  const count = woff.readUInt16BE(12);
  const head = Buffer.alloc(12 + count * 16);
  woff.copy(head, 0, 4, 8);
  const power = Math.floor(Math.log2(count));
  for (const [index, value] of [count, 16 * 2 ** power, power, (count - 2 ** power) * 16].entries()) head.writeUInt16BE(value, 4 + index * 2);
  let at = head.length;
  const tables = Array.from({ length: count }, (_, index) => {
    const row = 44 + index * 20;
    const [from, packed, length] = [4, 8, 12].map((step) => woff.readUInt32BE(row + step)) as [number, number, number];
    const part = woff.subarray(from, from + packed);
    woff.copy(head, 12 + index * 16, row, row + 4);
    for (const [step, value] of [woff.readUInt32BE(row + 16), at, length].entries()) head.writeUInt32BE(value, 16 + index * 16 + step * 4);
    const table = Buffer.alloc(Math.ceil(length / 4) * 4);
    (packed < length ? inflateSync(part) : part).copy(table);
    at += table.length;
    return table;
  });
  return Buffer.concat([head, ...tables]);
};
await writeFile(
  path.join(target, 'golos.ttf'),
  unpack(await readFile(path.join(root, 'node_modules/@fontsource/golos-text/files/golos-text-latin-700-normal.woff'))),
);

/** Icons become the relief of a medal: white is raised, black is the ground. */
for (const icon of Object.keys(ICONS))
  await sharp(Buffer.from(iconMask(icon)))
    .resize(1024, 1024)
    .greyscale()
    .png()
    .toFile(path.join(target, `masks/${icon}.png`));
console.log(`${jobs.length} models and ${Object.keys(ICONS).length} icons are in ${target}`);
