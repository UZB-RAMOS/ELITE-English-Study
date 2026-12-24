/** Small helpers for the drawings that are not photographs: the logo, the icons of the badges and the ground of the certificate. */
export const C = {
  ink: '#161213',
  teal: '#6F4A29',
  deep: '#523519',
  mint: '#EBD0A2',
  pale: '#F8EBD3',
  sun: '#DFB06C',
  gold: '#DFB06C',
  paper: '#FFFFFF',
  cream: '#F3EDE3',
  stamp: '#A9522A',
  violet: '#66702E',
  wood: '#A86A32',
} as const;
export const svg = (width: number, height: number, body: string, defs = '') =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}"><defs>${defs}</defs>${body}</svg>`;
export const rect = (x: number, y: number, w: number, h: number, fill: string, r = 0) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"/>`;
export const circle = (x: number, y: number, r: number, fill: string) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
export const path = (d: string, fill: string, rest = '') => `<path d="${d}" fill="${fill}" ${rest}/>`;
export const line = (d: string, stroke: string, width: number, rest = '') =>
  `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" ${rest}/>`;
export const star = (x: number, y: number, r: number, fill: string) =>
  path(
    `M${Array.from({ length: 10 }, (_, i) => {
      const a = (Math.PI / 5) * i - Math.PI / 2;
      const d = i % 2 ? r * 0.46 : r;
      return `${(x + Math.cos(a) * d).toFixed(1)} ${(y + Math.sin(a) * d).toFixed(1)}`;
    }).join('L')}Z`,
    fill,
  );
