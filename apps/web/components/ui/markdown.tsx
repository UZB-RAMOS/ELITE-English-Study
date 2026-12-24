import type { ReactNode } from 'react';

/** The small part of Markdown that lessons and tasks use. It builds React elements, so HTML in the text stays text. */
const INLINE = /(`[^`]+`|\*\*[^*]+\*\*|\[[^\]]+\]\(https:\/\/[^)\s]+\))/g;
const inline = (text: string): ReactNode[] =>
  text.split(INLINE).map((part, index) => {
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2)
      return (
        <code key={index} className="bg-surface-2 rounded px-1.5 py-0.5 font-mono text-[0.9em]">
          {part.slice(1, -1)}
        </code>
      );
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) return <strong key={index}>{part.slice(2, -2)}</strong>;
    const link = /^\[([^\]]+)\]\((https:\/\/[^)\s]+)\)$/.exec(part);
    return link ? (
      <a key={index} href={link[2]} target="_blank" rel="noopener noreferrer" className="text-accent underline">
        {link[1]}
      </a>
    ) : (
      part
    );
  });

/** `heading` is the level that `#` lines become, so a page keeps its heading order. */
export function Markdown({ text, heading: Heading = 'h3' }: { text: string; heading?: 'h2' | 'h3' }) {
  const blocks: ReactNode[] = [];
  const lines = text.split('\n');
  for (let i = 0; i < lines.length;) {
    const line = lines[i]!;
    const key = i;
    if (line.startsWith('```')) {
      const code: string[] = [];
      for (i += 1; i < lines.length && !lines[i]!.startsWith('```'); i += 1) code.push(lines[i]!);
      i += 1;
      blocks.push(
        <pre key={key} tabIndex={0} className="bg-surface-2 rounded-control overflow-x-auto p-3 font-mono text-sm">
          {code.join('\n')}
        </pre>,
      );
    } else if (/^#{1,4} /.test(line)) {
      blocks.push(
        <Heading key={key} className="pt-1 text-lg font-bold">
          {inline(line.replace(/^#+ /, ''))}
        </Heading>,
      );
      i += 1;
    } else if (/^[-*] |^\d+\. /.test(line)) {
      const ordered = /^\d/.test(line);
      const items: string[] = [];
      for (; i < lines.length && /^[-*] |^\d+\. /.test(lines[i]!); i += 1) items.push(lines[i]!.replace(/^([-*]|\d+\.) /, ''));
      const List = ordered ? 'ol' : 'ul';
      blocks.push(
        <List key={key} className={`space-y-1 pl-5 ${ordered ? 'list-decimal' : 'list-disc'}`}>
          {items.map((item, index) => (
            <li key={index}>{inline(item)}</li>
          ))}
        </List>,
      );
    } else if (line.startsWith('> ')) {
      const quote: string[] = [];
      for (; i < lines.length && lines[i]!.startsWith('> '); i += 1) quote.push(lines[i]!.slice(2));
      blocks.push(
        <blockquote key={key} className="border-stamp bg-surface-2 rounded-control border-l-4 px-4 py-2 whitespace-pre-line">
          {inline(quote.join('\n'))}
        </blockquote>,
      );
    } else if (line.trim() === '') i += 1;
    else {
      const paragraph: string[] = [];
      for (; i < lines.length && lines[i]!.trim() !== '' && !/^(#{1,4} |```|> |[-*] |\d+\. )/.test(lines[i]!); i += 1) paragraph.push(lines[i]!);
      blocks.push(
        <p key={key} className="whitespace-pre-line">
          {inline(paragraph.join('\n'))}
        </p>,
      );
    }
  }
  return <div className="space-y-3 break-words">{blocks}</div>;
}
