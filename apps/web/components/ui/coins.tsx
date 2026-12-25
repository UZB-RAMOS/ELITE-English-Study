import { formatNumber } from '@voyage/shared';
import { useTranslations } from 'next-intl';
import { BoltGlyph, CoinGlyph, StarGlyph } from './glyphs';

interface Props {
  count: number;
  /** For a reward: `+5 coin`. */
  plus?: boolean;
  className?: string;
}
const row = 'inline-flex items-center gap-1.5 whitespace-nowrap tabular-nums';
const text = (count: number, plus?: boolean) => `${plus ? '+' : ''}${formatNumber(count)}`;

/** An amount always looks the same: its sign, the number and the word. */
export function Coins({ count, plus, className = '' }: Props) {
  return (
    <span className={`${row} ${className}`}>
      <CoinGlyph className="size-5 shrink-0" />
      {useTranslations('common')('coins', { count: text(count, plus) })}
    </span>
  );
}
export function Points({ count, plus, className = '' }: Props) {
  return (
    <span className={`${row} ${className}`}>
      <StarGlyph className="size-5 shrink-0" />
      {useTranslations('common')('points', { count: text(count, plus) })}
    </span>
  );
}
export function Bolts({ count, plus, className = '' }: Props) {
  return (
    <span className={`${row} ${className}`}>
      <BoltGlyph className="size-5 shrink-0" />
      {useTranslations('common')('bolts', { count: text(count, plus) })}
    </span>
  );
}
