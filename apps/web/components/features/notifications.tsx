'use client';
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { dayKey, dayNumber, formatShortDate, formatTime } from '@voyage/shared';
import { Bell } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { Dialog } from '@/components/ui/dialog';
import { Duo } from '@/components/ui/duo';
import { QueryState } from '@/components/ui/query-state';
import { callApi, getJson } from '@/lib/client-api';
import { NOTIFICATION_KINDS, notificationText, type NotificationKind } from '@/lib/notification-text';

interface Item {
  id: string;
  type: NotificationKind;
  params: Record<string, string | number>;
  href: string | null;
  readAt: string | null;
  createdAt: string;
}
interface Page {
  items: Item[];
  next: string | null;
}
const PERIODS = ['today', 'yesterday', 'earlier'] as const;
type Period = (typeof PERIODS)[number];
const periodOf = (at: string): Period => {
  const gap = dayNumber(dayKey(new Date())) - dayNumber(dayKey(new Date(at)));
  return gap <= 0 ? 'today' : gap === 1 ? 'yesterday' : 'earlier';
};

function List({ onVisit }: { onVisit: (href: string) => void }) {
  const t = useTranslations('notify');
  const locale = useLocale();
  const router = useRouter();
  const queries = useQueryClient();
  const [unread, setUnread] = useState(false);
  const [kind, setKind] = useState<NotificationKind | ''>('');
  const list = useInfiniteQuery({
    queryKey: ['notifications', unread, kind],
    queryFn: ({ pageParam }) =>
      getJson<Page>(
        `/api/me/notifications?${new URLSearchParams({ ...(unread && { unread: '1' }), ...(kind && { type: kind }), ...(pageParam && { cursor: pageParam }) })}`,
      ),
    initialPageParam: '',
    getNextPageParam: (page) => page.next,
    staleTime: 0,
  });
  const read = useMutation({
    mutationFn: (ids?: string[]) => callApi('/api/me/notifications', { ids }),
    onSuccess: async () => {
      await queries.invalidateQueries({ queryKey: ['notifications'] });
      router.refresh();
    },
  });
  const items = list.data?.pages.flatMap((page) => page.items) ?? [];
  const visit = (item: Item) => {
    if (!item.readAt) read.mutate([item.id]);
    if (item.href) onVisit(item.href);
  };
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div role="group" aria-label={t('filter')} className="bg-surface-2 rounded-control inline-flex p-1">
          {[false, true].map((value) => (
            <button
              key={String(value)}
              type="button"
              aria-pressed={unread === value}
              onClick={() => setUnread(value)}
              className="text-muted aria-pressed:bg-primary aria-pressed:text-primary-contrast rounded-control min-h-9 px-3 text-sm font-semibold"
            >
              {value ? t('unread') : t('all')}
            </button>
          ))}
        </div>
        <label className="text-sm">
          <span className="sr-only">{t('kind')}</span>
          <select value={kind} onChange={(event) => setKind(event.target.value as NotificationKind | '')} className="field">
            <option value="">{t('all')}</option>
            {NOTIFICATION_KINDS.map((item) => (
              <option key={item} value={item}>
                {t(`group.${item}`)}
              </option>
            ))}
          </select>
        </label>
      </div>
      {!list.data && <QueryState error={list.error} onRetry={() => void list.refetch()} />}
      {list.data && items.length === 0 && <p className="text-muted py-8 text-center">{t('empty')}</p>}
      {items.some((item) => !item.readAt) && (
        <button type="button" onClick={() => read.mutate(undefined)} className="text-accent min-h-11 text-sm font-semibold">
          {t('readAll')}
        </button>
      )}
      {PERIODS.map((period) => {
        const rows = items.filter((item) => periodOf(item.createdAt) === period);
        if (!rows.length) return null;
        return (
          <section key={period}>
            <h3 className="text-muted mb-1 text-sm font-medium">{t(`period.${period}`)}</h3>
            <ul className="space-y-1">
              {rows.map((item) => {
                const { title, body } = notificationText(t, item, locale);
                const at = new Date(item.createdAt);
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => visit(item)}
                      className={`hover:bg-surface-2 rounded-control flex w-full gap-3 p-2 text-left ${item.readAt ? '' : 'bg-surface-2'}`}
                    >
                      <span aria-hidden="true" className={`mt-2 size-2 shrink-0 rounded-full ${item.readAt ? 'bg-transparent' : 'bg-primary'}`} />
                      <span className="min-w-0 flex-1">
                        <span className="block font-semibold">
                          {title}
                          {!item.readAt && <span className="sr-only"> ({t('unread')})</span>}
                        </span>
                        <span className="text-muted block text-sm break-words">{body}</span>
                      </span>
                      <time dateTime={item.createdAt} className="text-muted shrink-0 text-xs">
                        {period === 'earlier' ? formatShortDate(at) : formatTime(at)}
                      </time>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
      {list.hasNextPage && (
        <button type="button" disabled={list.isFetchingNextPage} onClick={() => void list.fetchNextPage()} className="btn btn-secondary w-full">
          {t('more')}
        </button>
      )}
    </div>
  );
}

export function Notifications({ unread }: { unread: number }) {
  const t = useTranslations('notify');
  const router = useRouter();
  const [open, setOpen] = useState(false);
  return (
    <Dialog
      title={t('title')}
      variant="panel"
      open={open}
      onOpenChange={setOpen}
      trigger={
        <button
          type="button"
          aria-label={unread ? t('openUnread', { count: unread }) : t('title')}
          title={t('title')}
          className="bg-surface-2 rounded-control relative grid size-11 shrink-0 place-items-center"
        >
          <Duo icon={Bell} className="size-6" />
          {unread > 0 && (
            <span
              aria-hidden="true"
              className="bg-primary text-primary-contrast absolute -top-1 -right-1 grid h-5 min-w-5 place-items-center rounded-full px-1 text-xs font-bold tabular-nums"
            >
              {unread > 99 ? '99+' : unread}
            </span>
          )}
        </button>
      }
    >
      <List
        onVisit={(href) => {
          setOpen(false);
          router.push(href);
        }}
      />
    </Dialog>
  );
}
