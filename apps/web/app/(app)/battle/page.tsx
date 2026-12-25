import { getBattleStats, getBattleTable, getEmotes, getEmoteSlots, getLoadouts } from '@voyage/db';
import { economyConfig, formatNumber } from '@voyage/shared';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { BattleProvider } from '@/components/features/battle/context';
import { EmoteShop } from '@/components/features/battle/emote-shop';
import { Rivals } from '@/components/features/battle/rivals';
import { SoundToggle } from '@/components/features/battle/sound-toggle';
import { BattleSetup, ChallengeButton, Counter, LobbyCounters } from '@/components/features/battle/setup';
import { Avatar } from '@/components/hero/hero';
import { Bolts, Coins } from '@/components/ui/coins';
import { Empty } from '@/components/ui/empty';
import { BoltGlyph } from '@/components/ui/glyphs';
import { LinkTabs } from '@/components/ui/link-tabs';
import { db } from '@/lib/db';
import { env } from '@/lib/env';
import { requireFeature } from '@/lib/features';
import { requireStudent } from '@/lib/session';

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getTranslations('nav'))('battle') });
const TABS = ['battle', 'rating', 'rivals', 'emotes'] as const;
type Props = PageProps<'/battle'>;

async function Table({ userId, all, groupId }: { userId: string; all: boolean; groupId: string | null }) {
  const t = await getTranslations('battle');
  const rows = all ? await getBattleTable(db(), null) : groupId ? await getBattleTable(db(), groupId) : [];
  const loadouts = await getLoadouts(
    db(),
    rows.map((row) => row.userId),
  );
  return (
    <div className="space-y-4">
      <LinkTabs
        label={t('who')}
        tabs={[
          { href: '/battle?tab=rating', label: t('group'), active: !all },
          { href: '/battle?tab=rating&all=1', label: t('everyone'), active: all },
        ]}
      />
      {!rows.some((row) => row.userId !== userId) && <Empty text={t(all ? 'noTable' : 'noGroupTable')} />}
      {rows.length > 0 && (
        <ol className="card space-y-1">
          {rows.map((row) => {
            const name = row.userId === userId ? t('you') : row.name;
            return (
              <li
                key={row.userId}
                className={`rounded-control flex min-h-14 flex-wrap items-center gap-3 px-3 py-1.5 ${row.userId === userId ? 'bg-primary text-primary-contrast font-bold' : ''}`}
              >
                <span className="w-8 text-right font-bold tabular-nums">{row.rank}</span>
                <Avatar loadout={loadouts.get(row.userId)!} />
                <span className="min-w-0 flex-1 basis-28 truncate">{name}</span>
                <span className="tabular-nums" title={t('ratio')}>
                  <span className="sr-only">{t('ratio')}: </span>
                  {row.wins}/{row.games}
                </span>
                <Bolts count={row.bolts} />
                {row.userId !== userId && <ChallengeButton userId={row.userId} name={name} />}
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}

export default async function BattlePage({ searchParams }: Props) {
  const [user, query, t] = [await requireStudent(), await searchParams, await getTranslations('battle')];
  await requireFeature('battle');
  const tab = TABS.find((item) => item === query.tab) ?? 'battle';
  const { REALTIME_URL: url } = env();
  const [stats, slots, group, branches, emotes] = await Promise.all([
    getBattleStats(db(), user.id),
    getEmoteSlots(db(), user.id),
    db().enrollment.findFirst({ where: { userId: user.id, active: true }, orderBy: { createdAt: 'asc' }, select: { groupId: true } }),
    tab === 'rivals' ? db().branch.findMany({ orderBy: { name: 'asc' }, select: { id: true, name: true } }) : [],
    tab === 'emotes' ? getEmotes(db(), user.id) : [],
  ]);
  const mine = [
    [t('bolts'), formatNumber(stats.bolts)],
    [t('streak'), stats.streak],
    [t('wins'), `${stats.wins}/${stats.games}`],
  ] as const;
  const join = typeof query.join === 'string' && /^[2-9A-HJ-NP-Z]{5}$/i.test(query.join) ? query.join.toUpperCase() : null;
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3">
        <h1 className="page-title mr-auto">{t('tab.battle')}</h1>
        <SoundToggle />
      </div>
      {!url ? (
        <Empty text={t('notConnected')} />
      ) : (
        <BattleProvider url={url} me={user.id} slots={slots} join={join}>
          <div className="space-y-3">
            <dl className="grid grid-cols-2 gap-3 max-sm:[&>:first-child]:col-span-2 sm:grid-cols-5">
              <LobbyCounters />
              {mine.map(([label, value]) => (
                <Counter key={label} label={label} value={value} />
              ))}
            </dl>
            {!stats.wonToday && (
              <p className="tile poster-cream flex items-center gap-3 text-2xl font-bold">
                <BoltGlyph className="size-9 shrink-0" />
                {t('firstWinBanner', { times: economyConfig.battle.firstWinMultiplier })}
              </p>
            )}
            <LinkTabs
              label={t('tab.battle')}
              tabs={TABS.map((item) => ({ href: item === 'battle' ? '/battle' : `/battle?tab=${item}`, label: t(`tab.${item}`), active: item === tab }))}
            />
            {tab === 'battle' ? (
              <BattleSetup />
            ) : tab === 'rating' ? (
              <Table userId={user.id} all={query.all === '1'} groupId={group?.groupId ?? null} />
            ) : tab === 'rivals' ? (
              <Rivals branches={branches} mine={user.branchId} />
            ) : (
              <>
                <p className="card flex flex-wrap gap-x-6 gap-y-1 font-bold tabular-nums">
                  <Bolts count={stats.bolts} />
                  <Coins count={stats.coins} />
                </p>
                <EmoteShop emotes={emotes} />
              </>
            )}
          </div>
        </BattleProvider>
      )}
    </div>
  );
}
