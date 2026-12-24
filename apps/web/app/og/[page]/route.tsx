import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { BRAND } from '@voyage/shared';
import { getTranslations } from 'next-intl/server';
import { ImageResponse } from 'next/og';
import { OG_SIZE, type OgImage } from '@/lib/seo';

/** The alphabet is split over several files; the renderer takes a missing letter from the next one. */
const FILES = [
  ['golos-text', 700],
  ['golos-text', 500],
] as const;
const SUBSETS = ['latin', 'latin-ext', 'cyrillic', 'cyrillic-ext'];
const loadAssets = async () => {
  const fonts = FILES.flatMap(([family, weight]) =>
    SUBSETS.map(async (subset) => ({
      name: `${family} ${subset}`,
      data: await readFile(path.join(process.cwd(), 'node_modules/@fontsource', family, 'files', `${family}-${subset}-${weight}-normal.woff`)),
      weight,
      style: 'normal' as const,
    })),
  );
  const [picture, logo] = await Promise.all(['og-image', 'icon-192'].map((name) => readFile(path.join(process.cwd(), `public/brand/${name}.png`), 'base64')));
  return { fonts: await Promise.all(fonts), picture: `data:image/png;base64,${picture}`, logo: `data:image/png;base64,${logo}` };
};
let assets: ReturnType<typeof loadAssets> | undefined;
const family = (name: string) => SUBSETS.map((subset) => `"${name} ${subset}"`).join(', ');

/** Social preview pictures, in the language given by `?lang=`. */
export const GET = async (_request: Request, { params }: { params: Promise<{ page: string }> }) => {
  const [t, landing, nav, { page }, { fonts, picture, logo }] = await Promise.all([
    getTranslations('seo'),
    getTranslations('landing'),
    getTranslations('nav'),
    params,
    (assets ??= loadAssets()),
  ]);
  const pages: Record<OgImage, [string, string]> = {
    home: [landing('title'), landing('description')],
    events: [nav('events'), t('events')],
    contest: [nav('contests'), t('contest')],
    verify: [t('verifyTitle'), t('verify')],
    help: [landing('help'), t('help')],
  };
  if (!Object.hasOwn(pages, page)) return new Response(null, { status: 404 });
  const [title, text] = pages[page as OgImage];
  return new ImageResponse(
    <div style={{ width: '100%', height: '100%', display: 'flex', position: 'relative', color: '#fdf6ea', fontFamily: family('golos-text') }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- rendered to a picture, not to a page */}
      <img src={picture} alt="" width={OG_SIZE.width} height={OG_SIZE.height} style={{ position: 'absolute', inset: 0 }} />
      <div
        style={{
          position: 'absolute',
          left: 24,
          top: 24,
          bottom: 24,
          width: 570,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          background: '#161213',
          borderRadius: 32,
          padding: 40,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
          {/* eslint-disable-next-line @next/next/no-img-element -- rendered to a picture, not to a page */}
          <img src={logo} alt="" width={104} height={104} />
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <div style={{ fontSize: 40, fontWeight: 700, lineHeight: 1.1 }}>{BRAND.short}</div>
            <div style={{ fontSize: 24, fontWeight: 500 }}>{BRAND.line}</div>
          </div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          <div style={{ fontSize: title.length > 24 ? 60 : 78, fontWeight: 700, lineHeight: 1, letterSpacing: '-0.045em' }}>{title}</div>
          <div style={{ fontSize: 26, fontWeight: 500, lineHeight: 1.35 }}>{text}</div>
        </div>
      </div>
    </div>,
    { ...OG_SIZE, fonts, headers: { 'Cache-Control': 'public, max-age=86400' } },
  );
};
