'use client';
import { formatShortDate } from '@voyage/shared';
import { ExternalLink, Flag, Heart, MessageCircle, Share2, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState, type FormEvent } from 'react';
import { Avatar } from '@/components/hero/hero';
import { Dialog } from '@/components/ui/dialog';
import { FormError } from '@/components/ui/form-error';
import { Picture } from '@/components/ui/picture';
import { callApi, type ApiResult } from '@/lib/client-api';
import type { CommentItem, FeedItem } from '@/lib/feed';
import { shareCard } from '@/lib/share-card';

const REASONS = ['RUDE', 'PRIVATE', 'SPAM', 'OTHER'] as const;
function ReportDialog({ targetType, targetId, label, className }: { targetType: 'POST' | 'COMMENT'; targetId: string; label: string; className: string }) {
  const t = useTranslations('blog');
  const [result, setResult] = useState<ApiResult<null> | null>(null);
  return (
    <Dialog
      title={t('report')}
      description={t('reportText')}
      trigger={
        <button type="button" className={className} aria-label={label}>
          <Flag className="size-5" aria-hidden="true" />
        </button>
      }
    >
      {result?.ok ? (
        <p role="status">{t('reported')}</p>
      ) : (
        <div className="grid gap-2">
          {REASONS.map((reason) => (
            <button
              key={reason}
              type="button"
              className="btn btn-secondary justify-start!"
              onClick={async () => setResult(await callApi('/api/blog/reports', { targetType, targetId, reason }))}
            >
              {t(`reason.${reason}`)}
            </button>
          ))}
          <FormError result={result} />
        </div>
      )}
    </Dialog>
  );
}

function Comments({ postId, max, onCount }: { postId: string; max: number; onCount: (count: number) => void }) {
  const t = useTranslations('blog');
  const [items, setItems] = useState<CommentItem[] | null>(null);
  const [result, setResult] = useState<ApiResult<CommentItem[]> | null>(null);
  const [text, setText] = useState('');
  const [replyTo, setReplyTo] = useState<CommentItem | null>(null);
  const [all, setAll] = useState(false);
  const [pending, setPending] = useState(false);
  const [held, setHeld] = useState(false);
  const receive = (response: ApiResult<CommentItem[]>) => {
    setResult(response);
    if (response.ok) {
      setItems(response.data);
      onCount(response.data.length);
    }
  };
  const load = async () => receive(await callApi<CommentItem[]>(`/api/blog/posts/${postId}/comments`, undefined, 'GET'));
  const send = async (event: FormEvent) => {
    event.preventDefault();
    setPending(true);
    const response = await callApi<{ held: boolean; items: CommentItem[] }>(`/api/blog/posts/${postId}/comments`, {
      body: text,
      parentId: replyTo?.id ?? null,
    });
    receive(response.ok ? { ok: true, data: response.data.items } : response);
    setHeld(response.ok && response.data.held);
    setPending(false);
    if (response.ok) {
      setText('');
      setReplyTo(null);
      setAll(true);
    }
  };
  const tops = items?.filter((item) => !item.parentId) ?? [];
  const shown = all ? tops : tops.slice(-3);
  const row = (item: CommentItem, reply: boolean) => (
    <div className="flex gap-3">
      <Avatar loadout={item.loadout} className="size-9" />
      <div className="min-w-0 flex-1">
        <p className="text-sm">
          <span className="font-semibold">{item.author}</span> <span className="text-muted">{formatShortDate(new Date(item.at))}</span>
        </p>
        <p className="break-words">{item.body}</p>
        {!reply && (
          <button type="button" onClick={() => setReplyTo(item)} className="text-accent inline-flex min-h-11 items-center text-sm font-medium">
            {t('reply')}
          </button>
        )}
      </div>
      {!item.mine && (
        <ReportDialog
          targetType="COMMENT"
          targetId={item.id}
          label={t('report')}
          className="text-muted hover:text-text grid size-11 shrink-0 place-items-center"
        />
      )}
    </div>
  );
  return (
    <section aria-label={t('comments')} className="border-border space-y-4 border-t pt-4">
      {!items && !result && (
        <button type="button" onClick={load} className="btn btn-secondary w-full">
          {t('showComments')}
        </button>
      )}
      {items?.length === 0 && <p className="text-muted">{t('noComments')}</p>}
      {items && tops.length > shown.length && (
        <button type="button" onClick={() => setAll(true)} className="text-accent min-h-11 font-medium">
          {t('allComments', { count: items.length })}
        </button>
      )}
      {shown.length > 0 && (
        <ul className="space-y-3">
          {shown.map((item) => (
            <li key={item.id}>
              {row(item, false)}
              <ul className="ml-8 space-y-3 empty:hidden sm:ml-12">
                {items!
                  .filter((reply) => reply.parentId === item.id)
                  .map((reply) => (
                    <li key={reply.id}>{row(reply, true)}</li>
                  ))}
              </ul>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={send} className="space-y-2">
        {replyTo && (
          <p className="text-muted flex items-center justify-between gap-2 text-sm">
            {t('replyTo', { name: replyTo.author })}
            <button type="button" className="text-accent min-h-11 font-medium" onClick={() => setReplyTo(null)}>
              {t('cancelReply')}
            </button>
          </p>
        )}
        <div className="flex gap-2">
          <input
            value={text}
            onChange={(event) => setText(event.target.value)}
            maxLength={max}
            aria-label={t('commentPlaceholder')}
            placeholder={t('commentPlaceholder')}
            className="field min-w-0 flex-1"
          />
          <button type="submit" className="btn btn-primary" disabled={pending || !text.trim()}>
            {t('send')}
          </button>
        </div>
        <p className="text-muted text-right text-sm tabular-nums">
          {text.length}/{max}
        </p>
        <p role="status" className="text-success text-sm empty:hidden">
          {held && t('commentHeld')}
        </p>
        <FormError result={result} />
      </form>
    </section>
  );
}

export function PostCard({ post, commentMax, brand }: { post: FeedItem; commentMax: number; brand: string }) {
  const t = useTranslations('blog');
  const router = useRouter();
  const [like, setLike] = useState({ on: post.liked, count: post.likeCount });
  const [comments, setComments] = useState({ open: false, count: post.commentCount });
  const [slide, setSlide] = useState(0);
  const [result, setResult] = useState<ApiResult<unknown> | null>(null);
  const { images } = post;
  const toggle = async () => {
    const before = like;
    setLike({ on: !before.on, count: before.count + (before.on ? -1 : 1) });
    const response = await callApi<{ likeCount: number }>(`/api/blog/posts/${post.id}/like`, { on: !before.on }, 'PUT');
    setResult(response);
    setLike(response.ok ? { on: !before.on, count: response.data.likeCount } : before);
  };
  const remove = async () => {
    const response = await callApi(`/api/blog/posts/${post.id}`, undefined, 'DELETE');
    setResult(response);
    if (response.ok) router.refresh();
  };
  const icon = 'text-muted hover:text-text inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 font-medium tabular-nums';
  const when = post.hours < 1 ? t('justNow') : post.hours < 24 ? t('hoursAgo', { count: post.hours }) : formatShortDate(new Date(post.at));
  return (
    <article className="card space-y-3">
      <header className="flex items-center gap-3">
        <Avatar loadout={post.loadout} className="size-11" />
        <div className="min-w-0 flex-1">
          {post.profile ? (
            <Link href={`/profile/${post.profile}`} className="block truncate font-semibold hover:underline">
              {post.author}
            </Link>
          ) : (
            <p className="truncate font-semibold">{post.author}</p>
          )}
          <p className="text-muted text-sm">
            {post.staff && `${t('teacher')}, `}
            {when}
          </p>
        </div>
        {post.themed && <span className="bg-accent text-accent-contrast rounded-control px-3 py-1 text-sm font-semibold">{t('themeLabel')}</span>}
      </header>
      {post.state !== 'VISIBLE' && <p className="text-warning text-sm font-medium">{t(`state.${post.state}`)}</p>}
      {post.title && <h2 className="text-lg font-bold break-words">{post.title}</h2>}
      <p className="break-words whitespace-pre-line">{post.body}</p>
      {post.link && (
        <a
          href={post.link}
          target="_blank"
          rel="noopener noreferrer nofollow ugc"
          className="text-accent inline-flex min-h-11 max-w-full items-center gap-2 font-medium underline"
        >
          <ExternalLink className="size-4 shrink-0" aria-hidden="true" />
          <span className="truncate">{post.link.replace('https://', '')}</span>
        </a>
      )}
      {images.length > 0 && (
        <div className="relative">
          <ul
            tabIndex={images.length > 1 ? 0 : undefined}
            aria-label={t('gallery')}
            onScroll={(event) => setSlide(Math.round(event.currentTarget.scrollLeft / event.currentTarget.clientWidth))}
            className="rounded-control flex snap-x snap-mandatory overflow-x-auto"
          >
            {images.map((src, index) => (
              <li key={src} className="bg-surface-2 w-full shrink-0 snap-center">
                {/* Signed addresses of private files, so the image optimiser cannot fetch them. */}
                <Picture
                  unoptimized
                  width={800}
                  height={600}
                  src={src}
                  alt={t('image', { number: index + 1, name: post.author })}
                  className="aspect-[4/3] w-full object-contain"
                />
              </li>
            ))}
          </ul>
          {images.length > 1 && (
            <span aria-hidden="true" className="absolute top-3 right-3 rounded-full bg-black/70 px-2.5 py-1 text-sm font-semibold text-white tabular-nums">
              {slide + 1}/{images.length}
            </span>
          )}
        </div>
      )}
      <footer className="flex items-center gap-2">
        <button
          type="button"
          aria-pressed={like.on}
          aria-label={t('like', { count: like.count })}
          disabled={post.state !== 'VISIBLE'}
          onClick={toggle}
          className={`${icon} aria-pressed:text-danger`}
        >
          <Heart className={`size-5 ${like.on ? 'fill-current' : ''}`} aria-hidden="true" />
          {like.count}
        </button>
        <button
          type="button"
          aria-expanded={comments.open}
          aria-label={t('commentCount', { count: comments.count })}
          disabled={post.state !== 'VISIBLE'}
          onClick={() => setComments({ ...comments, open: !comments.open })}
          className={icon}
        >
          <MessageCircle className="size-5" aria-hidden="true" />
          {comments.count}
        </button>
        <button
          type="button"
          aria-label={t('story')}
          onClick={() => void shareCard({ kicker: post.author, title: post.title || t('storyTitle'), text: post.body, footer: brand })}
          className={`${icon} ml-auto`}
        >
          <Share2 className="size-5" aria-hidden="true" />
        </button>
        {post.mine ? (
          <Dialog
            title={t('deleteTitle')}
            description={t('deleteText')}
            trigger={
              <button type="button" aria-label={t('delete')} className={icon}>
                <Trash2 className="size-5" aria-hidden="true" />
              </button>
            }
          >
            <button type="button" className="btn btn-primary w-full" onClick={remove}>
              {t('delete')}
            </button>
          </Dialog>
        ) : (
          <ReportDialog targetType="POST" targetId={post.id} label={t('report')} className={icon} />
        )}
      </footer>
      <FormError result={result} />
      {comments.open && <Comments postId={post.id} max={commentMax} onCount={(count) => setComments({ open: true, count })} />}
    </article>
  );
}
