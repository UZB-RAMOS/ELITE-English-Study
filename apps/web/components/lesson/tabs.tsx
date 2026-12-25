'use client';
import type { ElementKind } from '@voyage/shared';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Tabs } from 'radix-ui';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import type { POST } from '@/app/api/elements/[elementId]/view/route';
import { callRoute } from '@/lib/client-api';

export interface LessonTab {
  kind: ElementKind;
  /** Study steps on this tab that were never opened. Showing the tab counts them. */
  unseen: string[];
  body: ReactNode;
}

export function LessonTabs({ initial, tabs }: { initial: ElementKind; tabs: LessonTab[] }) {
  const t = useTranslations('lesson');
  const router = useRouter();
  const [chosen, setChosen] = useState<ElementKind | null>(null);
  const current = chosen ?? initial;
  const sent = useRef(new Set<string>());
  const see = useCallback(
    async (kind: ElementKind) => {
      const fresh = tabs.find((tab) => tab.kind === kind)?.unseen.filter((id) => !sent.current.has(id)) ?? [];
      if (!fresh.length) return;
      for (const id of fresh) sent.current.add(id);
      const answers = await Promise.all(fresh.map((id) => callRoute<typeof POST>(`/api/elements/${id}/view`, undefined as never)));
      answers.forEach((answer, index) => !answer.ok && sent.current.delete(fresh[index]!));
      if (answers.some((answer) => answer.ok)) router.refresh();
    },
    [router, tabs],
  );
  useEffect(() => void see(current), [see, current]);
  // The address remembers the tab for a reload. It is written past Next.js on purpose: `history.replaceState` is its own version, and a new
  // address during `router.refresh()` made it load the whole page again, which closed a quiz that had just been started. A refresh puts the
  // old address back, so it is written after every new list of tabs.
  useEffect(() => {
    if (chosen) History.prototype.replaceState.call(history, history.state, '', `?tab=${chosen.toLowerCase()}`);
  }, [chosen, tabs]);
  return (
    <Tabs.Root value={current} onValueChange={(value) => setChosen(value as ElementKind)} className="space-y-4">
      <Tabs.List aria-label={t('tabs')} className="border-border -mx-4 flex gap-1 overflow-x-auto border-b px-4 sm:-mx-5 sm:px-5 lg:-mx-6 lg:px-6">
        {tabs.map(({ kind }) => (
          <Tabs.Trigger
            key={kind}
            value={kind}
            className="text-muted data-[state=active]:border-primary data-[state=active]:text-text min-h-12 shrink-0 border-b-3 border-transparent px-3 font-semibold"
          >
            {t(`tab.${kind}`)}
          </Tabs.Trigger>
        ))}
      </Tabs.List>
      {tabs.map(({ kind, body }) => (
        <Tabs.Content key={kind} value={kind}>
          {body}
        </Tabs.Content>
      ))}
    </Tabs.Root>
  );
}
