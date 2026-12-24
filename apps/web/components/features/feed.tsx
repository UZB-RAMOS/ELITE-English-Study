'use client';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Empty } from '@/components/ui/empty';
import { FormError } from '@/components/ui/form-error';
import { callApi, type ApiResult } from '@/lib/client-api';
import type { FeedPage } from '@/lib/feed';
import { PostCard } from './post-card';

export function Feed({ tab, first, commentMax, brand }: { tab: string; first: FeedPage; commentMax: number; brand: string }) {
  const t = useTranslations('blog');
  // `first` changes after router.refresh(); pages loaded later stay below it.
  const [more, setMore] = useState<FeedPage | null>(null);
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<ApiResult<FeedPage> | null>(null);
  const known = new Set(first.items.map((post) => post.id));
  const items = [...first.items, ...(more?.items.filter((post) => !known.has(post.id)) ?? [])];
  const next = more ? more.next : first.next;
  const load = async () => {
    setPending(true);
    const response = await callApi<FeedPage>(`/api/blog/posts?tab=${tab}&cursor=${next}`, undefined, 'GET');
    setResult(response);
    setPending(false);
    if (response.ok) setMore({ items: [...(more?.items ?? []), ...response.data.items], next: response.data.next });
  };
  if (items.length === 0) return <Empty text={t('empty')} />;
  return (
    <div className="space-y-4">
      {items.map((post) => (
        <PostCard key={post.id} post={post} commentMax={commentMax} brand={brand} />
      ))}
      {pending && (
        <div aria-hidden="true" className="card animate-pulse space-y-3">
          <div className="bg-surface-2 h-10 w-40 rounded-full" />
          <div className="bg-surface-2 h-4 w-full rounded-full" />
          <div className="bg-surface-2 h-4 w-2/3 rounded-full" />
        </div>
      )}
      <FormError result={result} />
      {next && (
        <button type="button" className="btn btn-secondary w-full" disabled={pending} onClick={load}>
          {t('more')}
        </button>
      )}
    </div>
  );
}
