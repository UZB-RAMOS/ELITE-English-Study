import { readFileSync } from 'node:fs';
import path from 'node:path';
import { EMBLEM } from '../../components/three/emblem-shape.ts';
import { rect, svg } from './draw.ts';
import { LEAVES, SECOND_LINE, WORD } from './logo/shapes.ts';

/** The ground of the original logo. The gold needs it: on white it would be hard to see. */
const NIGHT = '#161213';
const tint = (name: string) => `data:image/png;base64,${readFileSync(path.join(import.meta.dirname, `logo/${name}-tint.png`)).toString('base64')}`;
/** Fills an outline with the shades of gold measured in the original. */
const gilded = (id: string, outline: string, name: string, width: number, height: number) =>
  `<clipPath id="${id}"><path clip-rule="evenodd" d="${outline}"/></clipPath><image href="${tint(name)}" width="${width}" height="${height}" preserveAspectRatio="none" clip-path="url(#${id})"/>`;
const put = (x: number, y: number, width: number, box: [number, number], body: string) =>
  `<svg x="${x}" y="${y}" width="${width}" height="${(width * box[1]) / box[0]}" viewBox="0 0 ${box[0]} ${box[1]}">${body}</svg>`;

const emblem = gilded('emblem', EMBLEM, 'emblem', 3000, 3000);
const words = `${gilded('words', WORD, 'words', 3260, 1100)}<linearGradient id="line" gradientUnits="userSpaceOnUse" x1="163" y1="0" x2="489" y2="0"><stop offset="0" stop-color="#D3A578"/><stop offset=".3" stop-color="#EFCB9C"/><stop offset=".6" stop-color="#D9AC7C"/><stop offset=".85" stop-color="#EBC594"/><stop offset="1" stop-color="#D3A578"/></linearGradient><path transform="scale(10) translate(-163 -404)" fill="none" stroke="url(#line)" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" d="${SECOND_LINE}"/>`;
export const LOGO_WORDS = svg(3260, 1100, words);
export const placeEmblem = (x: number, y: number, width: number) => put(x, y, width, [3000, 3000], emblem);
/** The whole logo as the school uses it. */
export const LOGO_FULL = svg(1280, 1280, `${rect(0, 0, 1280, 1280, NIGHT)}${placeEmblem(340, 208, 600)}${put(314, 852, 652, [3260, 1100], words)}`);
/** App icon: the emblem on its own ground. */
export const icon = (size: number, round: number) =>
  svg(512, 512, `${rect(0, 0, 512, 512, NIGHT, round)}${placeEmblem((512 - size) / 2, (512 - size) / 2, size)}`);

const gold =
  '<linearGradient id="gold" gradientUnits="userSpaceOnUse" x1="300" y1="200" x2="2700" y2="2800"><stop offset="0" stop-color="#C99A55"/><stop offset=".28" stop-color="#F6C06C"/><stop offset=".55" stop-color="#E2AC63"/><stop offset=".78" stop-color="#F8C570"/><stop offset="1" stop-color="#C08E52"/></linearGradient>';
/** Thin lines vanish at the size of a menu, so there the frame and the letter are heavier and the inner branch is left out. */
const letter = 'M1225 977H1965V1087H1375V1540H1880V1645H1375V1897H1965V2007H1225V1200L1088 1410 985 1343Z';
const bold = (scale: number) => `<path fill="url(#gold)" transform="translate(1500 1491) scale(${scale}) translate(-1500 -1491)" d="${letter}"/>`;
const frame = (width: number) => {
  const r = 1404 - width / 2;
  return `<path fill="none" stroke="url(#gold)" stroke-width="${width * 0.7071}" d="M1502 ${1491 - r} ${1502 + r} 1491 1502 ${1491 + r} ${1502 - r} 1491Z"/>`;
};
export const MARK = svg(
  512,
  512,
  `${rect(0, 0, 512, 512, NIGHT, 88)}${put(22, 22, 468, [3000, 3000], `${gold}<path fill="url(#gold)" fill-rule="evenodd" d="${LEAVES}"/>${frame(80)}${bold(1.12)}`)}`,
);
/** For the tab of the browser, 16 to 32 pixels. */
export const FAVICON = svg(512, 512, `${rect(0, 0, 512, 512, NIGHT, 88)}${put(6, 8, 500, [3000, 3000], `${gold}${frame(190)}${bold(1.3)}`)}`);
