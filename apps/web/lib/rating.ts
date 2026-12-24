import { getTop, type Board, type BoardScope, type RatingRow } from '@voyage/db';
import { economyConfig } from '@voyage/shared';
import { db } from './db';

interface Snapshot {
  rows: Promise<RatingRow[]>;
  at: number;
}
const snapshots = new Map<string, Snapshot>();

/** Top lists are snapshots: typing is refreshed every few minutes, the rest once a minute. Concurrent readers share one query. */
export const getSnapshot = (board: Board, scope: BoardScope): Snapshot => {
  const ttl = board === 'TYPING' ? economyConfig.typing.topRefreshMinutes * 60_000 : 60_000;
  const key = [board, scope.groupId, scope.branchId, scope.season?.startsAt.getTime()].join(':');
  const saved = snapshots.get(key);
  if (saved && saved.at + ttl > Date.now()) return saved;
  const rows = getTop(db(), board, scope, 50);
  rows.catch(() => snapshots.delete(key));
  const fresh = { rows, at: Date.now() };
  snapshots.set(key, fresh);
  return fresh;
};
