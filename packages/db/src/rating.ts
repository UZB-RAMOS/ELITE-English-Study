import type { Db } from './client';
import { Prisma } from './generated/prisma/client';

/** Six tabs: total XP, season, group, branch, typing, battle. Group and branch show total XP inside that circle. */
export const BOARDS = ['XP', 'SEASON', 'GROUP', 'BRANCH', 'TYPING', 'BATTLE'] as const;
export type Board = (typeof BOARDS)[number];
export interface BoardScope {
  season?: { startsAt: Date; endsAt: Date } | null;
  groupId?: string | null;
  branchId?: string | null;
}
export interface RatingRow {
  userId: string;
  name: string;
  level: number;
  score: number;
  extra: number;
  rank: number;
}

const XP = Prisma.sql`SELECT w."userId", w."balance" AS score, 0 AS extra,
  (SELECT max(l."createdAt") FROM "LedgerEntry" l WHERE l."userId" = w."userId" AND l."currency" = 'XP') AS at
  FROM "Wallet" w WHERE w."currency" = 'XP' AND w."balance" > 0`;
/** Each board is a query of (userId, score, extra, at). `at` is the moment the score was reached: the earlier one wins a tie. */
const source = (board: Board, { season }: BoardScope): Prisma.Sql => {
  switch (board) {
    case 'SEASON':
      return Prisma.sql`SELECT "userId", sum("amount") AS score, 0 AS extra, max("createdAt") AS at FROM "LedgerEntry"
        WHERE "currency" = 'XP' AND "createdAt" >= ${season?.startsAt ?? new Date()} AND "createdAt" < ${season?.endsAt ?? new Date(0)} GROUP BY 1 HAVING sum("amount") > 0`;
    case 'BATTLE':
      return Prisma.sql`SELECT "userId", count(*) FILTER (WHERE "won") AS score, sum("bolts") AS extra, max("createdAt") FILTER (WHERE "won") AS at
        FROM "BattleParticipant" GROUP BY 1 HAVING count(*) FILTER (WHERE "won") > 0`;
    case 'TYPING':
      return Prisma.sql`SELECT DISTINCT ON ("userId") "userId", round("wpm"::numeric) AS score, round("accuracy"::numeric) AS extra, "createdAt" AS at
        FROM "TypingResult" WHERE "flags" = '{}' ORDER BY "userId", "wpm" DESC, "createdAt"`;
    default:
      return XP;
  }
};

const ranked = (board: Board, scope: BoardScope) => {
  const within =
    board === 'BRANCH'
      ? Prisma.sql`AND u."branchId" = ${scope.branchId ?? ''}`
      : board === 'GROUP'
        ? Prisma.sql`AND EXISTS (SELECT 1 FROM "Enrollment" e WHERE e."userId" = u."id" AND e."active" AND e."groupId" = ${scope.groupId ?? ''})`
        : Prisma.empty;
  return Prisma.sql`
    SELECT u."id" AS "userId", u."publicName" AS "name", u."level", b.score::int AS score, b.extra::int AS extra,
           (row_number() OVER (ORDER BY b.score DESC, b.at ASC, u."id"))::int AS rank
    FROM (${source(board, scope)}) b JOIN "User" u ON u."id" = b."userId"
    WHERE u."role" = 'STUDENT' AND u."active" ${within}`;
};

export const getTop = (db: Db, board: Board, scope: BoardScope = {}, limit = 100): Promise<RatingRow[]> =>
  db.$queryRaw<RatingRow[]>`SELECT * FROM (${ranked(board, scope)}) t ORDER BY t.rank LIMIT ${limit}`;
/** The reader's own place is always computed exactly, even when the top list comes from a cache. */
export const getMyRank = async (db: Db, board: Board, scope: BoardScope, userId: string): Promise<RatingRow | null> =>
  (await db.$queryRaw<RatingRow[]>`SELECT * FROM (${ranked(board, scope)}) t WHERE t."userId" = ${userId}`)[0] ?? null;
