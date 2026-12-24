import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { Children, cloneElement, isValidElement, type ReactElement, type ReactNode } from 'react';

export async function AdminPage({
  title,
  back,
  actions,
  children,
}: {
  title: string;
  /** Only pages below a screen of the menu need a way back. */
  back?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  const t = await getTranslations('admin');
  return (
    <div className="space-y-3">
      {back && (
        <Link href={back} className="text-accent inline-flex min-h-11 items-center gap-1 font-medium">
          <ArrowLeft className="size-4" aria-hidden="true" />
          {t('back')}
        </Link>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="page-title">{title}</h1>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>
      {children}
    </div>
  );
}

type WithChildren = ReactElement<{ children?: ReactNode; className?: string }>;
/** The words of a heading cell. A heading that only screen readers hear names a column of buttons and gives no label. */
const wordsOf = (node: ReactNode): string => {
  if (typeof node === 'string') return node;
  if (!isValidElement(node)) return '';
  const { children, className } = (node as WithChildren).props;
  return className?.includes('sr-only') ? '' : Children.toArray(children).map(wordsOf).join('');
};
const STACK_FROM = 5;
/**
 * A wide table scrolls inside its card and never widens the page. In a narrow place a table of five or more columns turns into a list:
 * every row becomes a small sheet where each value stands under the name of its column.
 */
export function TableCard({
  label,
  head,
  stack = head.length >= STACK_FROM,
  children,
}: {
  label: string;
  head: ReactNode[];
  stack?: boolean;
  children: ReactNode;
}) {
  const names = head.map(wordsOf);
  const rows = Children.toArray(children).map((row) => {
    const cells = Children.toArray((row as WithChildren).props.children).map((cell, index) =>
      cloneElement(
        cell as WithChildren,
        { role: 'cell', 'data-label': names[index] || undefined } as object,
        <div>{(cell as WithChildren).props.children}</div>,
      ),
    );
    return cloneElement(row as WithChildren, { role: 'row' } as object, cells);
  });
  return (
    <div tabIndex={0} role="region" aria-label={label} className={`card relative overflow-x-auto p-0! ${stack ? 'stack' : ''}`}>
      {/* The roles are written out because a table that is drawn as a list loses its own. */}
      <table role="table" className="w-full text-left text-sm">
        <thead role="rowgroup" className="bg-surface-2">
          <tr role="row">
            {head.map((cell, index) => (
              <th key={index} role="columnheader" scope="col" className="px-4 py-3 font-semibold whitespace-nowrap">
                {cell}
              </th>
            ))}
          </tr>
        </thead>
        <tbody role="rowgroup" className="divide-border divide-y">
          {rows}
        </tbody>
      </table>
    </div>
  );
}

export async function Pager({ page, pages, href }: { page: number; pages: number; href: (page: number) => string }) {
  const t = await getTranslations('admin');
  if (pages < 2) return null;
  return (
    <nav aria-label={t('pages')} className="flex items-center justify-center gap-3">
      {page > 0 && (
        <Link href={href(page - 1)} className="btn btn-secondary">
          {t('previous')}
        </Link>
      )}
      <span className="tabular-nums">
        {page + 1}/{pages}
      </span>
      {page < pages - 1 && (
        <Link href={href(page + 1)} className="btn btn-secondary">
          {t('next')}
        </Link>
      )}
    </nav>
  );
}
