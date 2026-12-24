/** Two sheets that carry photographs from Blender: the grounds are drawn here, `art.ts` lays the pictures on them. */
import { C, path, rect, svg } from './draw.ts';
import { placeEmblem } from './logo.ts';

/** The ground of the shared picture: the site lays its words on the left and the open book on the right. */
export const OG = svg(
  1200,
  630,
  `${rect(0, 0, 1200, 630, '#070505')}${rect(606, 24, 570, 582, 'url(#panel)', 32)}`,
  '<radialGradient id="panel" cx=".5" cy=".42" r=".75"><stop offset="0" stop-color="#4a3219"/><stop offset="1" stop-color="#1b130d"/></radialGradient>',
);

/** A4 at 300 dpi. The site writes the name, the contest and the place into the empty middle. */
export const CERTIFICATE = svg(
  3508,
  2480,
  `${rect(0, 0, 3508, 2480, C.paper)}${path('M140 2010q710-190 1610-60t1618-110v430H140Z', '#F6F0E4')}${path('M140 2160q810-130 1710-20t1518-60v260H140Z', '#F3E4C6')}
<rect x="90" y="90" width="3328" height="2300" rx="28" fill="none" stroke="${C.teal}" stroke-width="18"/><rect x="132" y="132" width="3244" height="2216" rx="14" fill="none" stroke="${C.sun}" stroke-width="7"/>
${placeEmblem(1534, 180, 440)}`,
);
