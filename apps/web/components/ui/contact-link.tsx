import { Send } from 'lucide-react';
import type { ReactNode } from 'react';
import { contactUrl } from '@/lib/contact';

/** Opens a chat with the school in Telegram, in another tab, so the visitor does not lose the page. */
export function ContactLink({ draft, className, children }: { draft?: string; className: string; children: ReactNode }) {
  return (
    <a href={contactUrl(draft)} target="_blank" rel="noopener noreferrer" className={className}>
      <Send className="size-5 shrink-0" aria-hidden="true" />
      {children}
    </a>
  );
}
