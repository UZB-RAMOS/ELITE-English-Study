import type { AchievementMetric } from '@voyage/shared';
import type { Db } from './client';

type Metrics = Record<AchievementMetric, number>;

/** One round trip: every metric is a scalar subquery on an index that starts with the user. A quiz is done at 60 percent, a voice or a text when it is sent. */
export const getMetrics = async (db: Db, userId: string): Promise<Metrics> => {
  const [row] = await db.$queryRaw<Metrics[]>`
    WITH "done" AS (
      SELECT "taskId" FROM "PracticeAttempt" WHERE "userId" = ${userId} AND "percent" >= 60
      UNION SELECT "taskId" FROM "Recording" WHERE "userId" = ${userId}
      UNION SELECT "taskId" FROM "Writing" WHERE "userId" = ${userId}
    )
    SELECT
      (SELECT count(*) FROM "LessonCompletion" WHERE "userId" = ${userId} AND "percent" >= 60)::int AS "lessons",
      (SELECT count(*) FROM "HomeworkSubmission" WHERE "userId" = ${userId})::int AS "homework",
      (SELECT count(*) FROM "QuizAttempt" WHERE "userId" = ${userId} AND "percent" = 100)::int AS "perfectTests",
      (SELECT count(*) FROM "Attendance" WHERE "userId" = ${userId} AND "state" = 'PRESENT')::int AS "attended",
      (SELECT count(*) FROM "WordReview" WHERE "userId" = ${userId} AND "learnedAt" IS NOT NULL)::int AS "wordsLearned",
      (SELECT count(*) FROM "ReviewSession" WHERE "userId" = ${userId} AND "finishedAt" IS NOT NULL)::int AS "reviewDays",
      (SELECT count(*) FROM "done" d JOIN "PracticeTask" t ON t."id" = d."taskId" AND t."kind" = 'LISTENING')::int AS "listening",
      (SELECT count(DISTINCT "taskId") FROM "Recording" WHERE "userId" = ${userId})::int AS "speaking",
      (SELECT count(*) FROM "Writing" WHERE "userId" = ${userId})::int AS "writing",
      COALESCE((SELECT "best" FROM "StreakState" WHERE "userId" = ${userId}), 0)::int AS "streakBest",
      (SELECT count(*) FROM "done")::int AS "practice",
      (SELECT count(DISTINCT t."kind") FROM "done" d JOIN "PracticeTask" t ON t."id" = d."taskId")::int AS "sections",
      (SELECT count(DISTINCT "day") FROM "DailyTrioProgress" WHERE "userId" = ${userId})::int AS "trioDays",
      (SELECT count(*) FROM "SurveyResponse" WHERE "userId" = ${userId})::int AS "surveys",
      (SELECT count(*) FROM "EventRegistration" WHERE "userId" = ${userId} AND "attended")::int AS "events",
      (SELECT count(*) FROM "Purchase" WHERE "userId" = ${userId} AND "state" <> 'CANCELLED')::int AS "purchases",
      (SELECT count(*) FROM "BattleParticipant" WHERE "userId" = ${userId} AND "won")::int AS "battleWins",
      (SELECT count(*) FROM "BattleParticipant" WHERE "userId" = ${userId} AND "flawless")::int AS "flawless",
      (SELECT count(*) FROM "GameSession" WHERE "userId" = ${userId} AND "finished")::int AS "gamesFinished",
      (SELECT count(*) FROM "TypingResult" WHERE "userId" = ${userId} AND "flags" = '{}')::int AS "typingRuns",
      COALESCE((SELECT floor(max("wpm")) FROM "TypingResult" WHERE "userId" = ${userId} AND "flags" = '{}'), 0)::int AS "bestWpm",
      (SELECT count(*) FROM "PrixResult" WHERE "userId" = ${userId})::int AS "prixStages",
      (SELECT count(*) FROM "TeamMember" WHERE "userId" = ${userId})::int AS "contests"`;
  return row!;
};

/** Grants everything whose target is reached and returns the whole catalogue with progress. */
export const syncAchievements = async (db: Db, userId: string) => {
  const [catalog, metrics, owned] = await Promise.all([
    db.achievement.findMany({ orderBy: { order: 'asc' } }),
    getMetrics(db, userId),
    db.userAchievement.findMany({ where: { userId }, select: { achievementId: true, createdAt: true } }),
  ]);
  const has = new Map(owned.map((row) => [row.achievementId, row.createdAt]));
  const value = (metric: string) => metrics[metric as AchievementMetric] ?? 0;
  const fresh = catalog.filter((item) => !has.has(item.id) && value(item.metric) >= item.target);
  if (fresh.length) await db.userAchievement.createMany({ data: fresh.map((item) => ({ userId, achievementId: item.id })), skipDuplicates: true });
  const isFresh = new Set(fresh.map((item) => item.id));
  return catalog.map((item) => ({
    key: item.key,
    category: item.category,
    target: item.target,
    value: Math.min(value(item.metric), item.target),
    done: has.has(item.id) || isFresh.has(item.id),
    fresh: isFresh.has(item.id),
    at: has.get(item.id) ?? (isFresh.has(item.id) ? new Date() : null),
  }));
};
