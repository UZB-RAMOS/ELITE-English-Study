import { hasChannelReward } from '@voyage/db';
import { economyConfig, formatShortDate } from '@voyage/shared';
import { getTranslations } from 'next-intl/server';
import { ActionButton } from '@/components/features/action-button';
import { Coins } from '@/components/ui/coins';
import { db } from '@/lib/db';
import { env } from '@/lib/env';
import type { SessionUser } from '@/lib/session';
import { telegramReady } from '@/lib/telegram';

/** The latest posts that the bot received as a channel administrator, and the one-time reward for joining. */
export async function ChannelCard({ user }: { user: SessionUser }) {
  const url = env().TELEGRAM_CHANNEL_URL;
  if (!url) return null;
  const [t, posts, rewarded] = await Promise.all([
    getTranslations('telegram'),
    db().channelPost.findMany({ orderBy: { messageId: 'desc' }, take: 3 }),
    hasChannelReward(db(), user.id),
  ]);
  const offer = telegramReady() && !rewarded;
  return (
    <section className="card space-y-3">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-lg font-bold">{t('channel')}</h2>
        {offer && <Coins count={economyConfig.channelCoin} plus className="font-bold" />}
      </div>
      <p className="text-muted">{t('channelText')}</p>
      {posts.length > 0 && (
        <ul className="divide-border divide-y">
          {posts.map((post) => (
            <li key={post.id} className="py-2">
              <p className="text-muted text-sm">{formatShortDate(post.postedAt)}</p>
              <p className="line-clamp-3 break-words whitespace-pre-line">{post.text}</p>
            </li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap items-start gap-3">
        <a href={url} target="_blank" rel="noopener noreferrer" className="btn btn-secondary">
          {t('join')}
        </a>
        {offer && user.telegramId && <ActionButton label={t('check')} path="/api/me/telegram/channel" className="btn btn-primary" />}
      </div>
      {offer && !user.telegramId && <p className="text-muted text-sm">{t('linkFirst')}</p>}
    </section>
  );
}
