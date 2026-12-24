import { economyConfig, formatNumber } from '@voyage/shared';
import { getTranslations } from 'next-intl/server';
import { Empty } from '@/components/ui/empty';
import type { ContestView } from '@/lib/contest';
import { db } from '@/lib/db';

export async function ContestResults({ view: { contest, team: own } }: { view: ContestView }) {
  const t = await getTranslations('contest');
  if (contest.phase !== 'RESULTS') return <Empty text={t('noResults')} />;
  const teams = await db().team.findMany({
    where: { eventId: contest.id, place: { not: null } },
    orderBy: [{ place: 'asc' }, { name: 'asc' }],
    include: { branch: { select: { name: true } } },
  });
  const prizes = contest.prizes.length ? contest.prizes : economyConfig.contest.prizes;
  return (
    <div className="card relative overflow-x-auto p-0!" tabIndex={0} role="region" aria-label={t('tab.results')}>
      <table className="w-full text-left">
        <thead>
          <tr className="text-muted text-sm">
            {(['placeHead', 'participant', 'branch', 'score', 'prize'] as const).map((head) => (
              <th key={head} scope="col" className="px-4 py-3 font-semibold">
                {t(head)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-border divide-y">
          {teams.map((team) => (
            <tr key={team.id} className={team.id === own?.id ? 'bg-surface-2' : ''}>
              <td className="px-4 py-3 font-bold tabular-nums">{team.place}</td>
              <td className="px-4 py-3 font-semibold">
                {team.name}
                {team.id === own?.id && <span className="text-muted font-normal"> ({t('yours')})</span>}
              </td>
              <td className="px-4 py-3">{team.branch.name}</td>
              <td className="px-4 py-3 tabular-nums">{team.score}</td>
              <td className="text-coin px-4 py-3 font-semibold tabular-nums">
                {prizes[team.place! - 1] ? `${formatNumber(prizes[team.place! - 1]!)} COIN` : '—'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
