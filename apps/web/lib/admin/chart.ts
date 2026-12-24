import type { AnalyticsDay } from '@voyage/db';
import { formatMoney, formatMonth, formatNumber, UZ_MONTHS, type Locale } from '@voyage/shared';
import type { Column } from '@/components/admin/column-chart';

/** The next number that is easy to read, so the highest column fills at least two thirds of the chart. */
const roundUp = (value: number): number => {
  const power = 10 ** Math.floor(Math.log10(Math.max(1, value)));
  return [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].map((step) => step * power).find((step) => step >= value)!;
};
const topOf = (columns: Column[], text: (value: number) => string) => {
  const highest = Math.max(...columns.map((column) => column.value));
  const value = roundUp(highest);
  // A chart of zeros has no scale to name.
  return { value, text: highest ? text(value) : '\u00A0' };
};
const shortDay = (day: string) => `${day.slice(8)}.${day.slice(5, 7)}`;
/** Every third day has its date under the axis, counted from today. */
export const dayColumns = (series: AnalyticsDay[], key: 'active' | 'earned' | 'spent') => {
  const columns = series.map((row, index) => ({
    tick: (series.length - 1 - index) % 3 ? '' : shortDay(row.day),
    name: shortDay(row.day),
    value: row[key],
    text: formatNumber(row[key]),
  }));
  return { columns, top: topOf(columns, formatNumber) };
};
/** Three letters are enough for every month but June and July, which begin alike. */
const UZ_SHORT = UZ_MONTHS.map((name) => ({ iyun: 'iyn', iyul: 'iyl' })[name as string] ?? name.slice(0, 3));
export const monthColumns = (months: { month: string; som: number }[], locale: Locale) => {
  const short = (month: string) =>
    locale === 'uz'
      ? UZ_SHORT[Number(month.slice(5)) - 1]!
      : new Intl.DateTimeFormat(locale === 'ru' ? 'ru-RU' : 'en-GB', { timeZone: 'UTC', month: 'short' }).format(new Date(`${month}-01`));
  const columns = months.map(({ month, som }) => ({ tick: short(month), name: formatMonth(month, locale), value: som, text: formatMoney(som, locale) }));
  return { columns, top: topOf(columns, (value) => formatMoney(value, locale)) };
};
