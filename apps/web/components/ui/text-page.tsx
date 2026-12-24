import { pick } from '@voyage/shared';
import { getLocale } from 'next-intl/server';
import { getBlock } from '@/lib/blocks';
import { Markdown } from './markdown';

/** A page whose text the school edits in the staff panel. */
export async function TextPage({ block, title, missing }: { block: string; title: string; missing: string }) {
  const [text, locale] = await Promise.all([getBlock(block), getLocale()]);
  return (
    <article className="mx-auto w-full max-w-3xl space-y-4">
      <h1 className="page-title">{title}</h1>
      <div className="card space-y-3">{text ? <Markdown heading="h2" text={pick(text, 'body', locale)} /> : <p>{missing}</p>}</div>
    </article>
  );
}
