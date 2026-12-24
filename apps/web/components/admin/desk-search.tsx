'use client';
import { Search } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useTransition } from 'react';

const PAUSE = 250;
/** Finds people while the name is being typed. Without scripts it is a plain form with a button. */
export function DeskSearch({ text }: { text: string }) {
  const t = useTranslations('admin');
  const router = useRouter();
  const [pending, start] = useTransition();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const look = (value: string) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const query = value.trim();
      start(() => router.replace(query ? `/admin/desk?${new URLSearchParams({ q: query })}` : '/admin/desk', { scroll: false }));
    }, PAUSE);
  };
  return (
    <form role="search" action="/admin/desk" className="flex gap-2" aria-busy={pending}>
      <label className="relative block min-w-0 flex-1">
        <span className="sr-only">{t('desk.search')}</span>
        <Search
          className={`text-[var(--tile)] pointer-events-none absolute top-1/2 left-4 size-6 -translate-y-1/2 ${pending ? 'animate-pulse' : ''}`}
          aria-hidden="true"
        />
        <input
          type="search"
          name="q"
          key={text ? 'q' : 'empty'}
          defaultValue={text}
          maxLength={60}
          autoComplete="off"
          placeholder={t('desk.search')}
          onChange={(event) => look(event.target.value)}
          className="field field-poster min-h-14! pl-13! text-lg!"
        />
      </label>
      <button type="submit" className="btn btn-poster max-sm:hidden">
        {t('find')}
      </button>
    </form>
  );
}
