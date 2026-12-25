/**
 * What a student collects, in colour: the flame of days in a row, the coin, the star of points and the bolt of battles. They stand beside
 * numbers all over the site, so each has one shape and one colour everywhere. Our own drawings; the colours are tokens in `themes.css`.
 */
interface Props {
  className?: string;
}
const svg = { viewBox: '0 0 24 24', 'aria-hidden': true, strokeLinejoin: 'round', strokeLinecap: 'round' } as const;

export const FlameGlyph = ({ className = 'size-6' }: Props) => (
  <svg {...svg} className={className}>
    <path
      fill="var(--glyph-flame)"
      d="M12.6 1.6c.4 3 1.9 4.6 3.6 6.4 1.9 2 3.3 4.1 3.3 7A7.5 7.5 0 0 1 12 22.500a7.5 7.5 0 0 1-7.5-7.500c0-2.4 1-4.3 2.4-5.7.3 1.5 1 2.5 2.1 3 0-4.2 1.1-7.8 3.6-10.700Z"
    />
    <path fill="var(--glyph-core)" d="M12.3 12c1.9 1.5 3.3 3 3.3 5.200a3.6 3.6 0 0 1-7.2.1c0-2.1 1.5-2.9 3.9-5.300Z" />
  </svg>
);
export const CoinGlyph = ({ className = 'size-6' }: Props) => (
  <svg {...svg} className={className}>
    <circle cx="12" cy="12" r="10.2" fill="var(--glyph-coin)" stroke="var(--glyph-edge)" strokeWidth="1.6" />
    <path d="M15 8H9.500v8H15M9.5 12h4.5" fill="none" stroke="var(--glyph-edge)" strokeWidth="2.2" />
  </svg>
);
export const StarGlyph = ({ className = 'size-6' }: Props) => (
  <svg {...svg} className={className}>
    <path fill="var(--glyph-star)" stroke="var(--glyph-edge)" strokeWidth="1.6" d="m12 2.2 3 6.2 6.8.9-5 4.7 1.3 6.8-6.1-3.3-6.1 3.3 1.3-6.8-5-4.7 6.8-.9Z" />
  </svg>
);
export const BoltGlyph = ({ className = 'size-6' }: Props) => (
  <svg {...svg} className={className}>
    <path fill="var(--glyph-bolt)" stroke="var(--glyph-bolt)" strokeWidth="1.6" d="M13.8 2.2 4.6 13.600h6l-1 8.2 9.8-12.200h-6.500Z" />
  </svg>
);
export const GLYPHS = { COIN: CoinGlyph, XP: StarGlyph, BATTLE_BOLT: BoltGlyph } as const;
