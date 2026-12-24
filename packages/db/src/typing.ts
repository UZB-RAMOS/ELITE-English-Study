import { randomInt } from 'node:crypto';
import {
  COURSE_LESSONS,
  dayKey,
  dayNumber,
  dayStart,
  isComplete,
  metricsOf,
  PHRASE_SECONDS,
  prixPoints,
  prixStageNumber,
  replayTyping,
  timelineOf,
  typingFlags,
  WORD_SECONDS,
  type EconomyConfig,
  type Keystroke,
  type TypingMetrics,
  type TypingRules,
} from '@voyage/shared';
import type { Db, Tx } from './client';
import { DomainError } from './errors';
import { Prisma } from './generated/prisma/client';
import type { TypingMode } from './generated/prisma/enums';
import { lockUser } from './ledger';
import { pay, trioTask } from './progress';

/** A started run. The web app signs it, so the text, the limit and the start time cannot be changed by the browser. */
export interface TypingRun {
  id: string;
  userId: string;
  mode: TypingMode;
  textId: string | null;
  /** Empty for a dictation: the browser gets only the audio, the text stays on the server. */
  text: string;
  seconds: number | null;
  startedAt: number;
  stageId?: string;
}
export interface RunRequest {
  mode: TypingMode;
  key?: string;
  seconds?: number;
}
/** In word modes a space ends the word, so one missed letter does not shift the rest of a dictation. */
export const rulesFor = (mode: TypingMode): TypingRules => ({ words: mode === 'WORDS' || mode === 'DICTATION' });
const valid = { flags: { isEmpty: true } };
const WORDS_PER_SECOND = 4;
/** Runs below this are stored but earn nothing, so an idle minute is worth nothing. */
const MIN_CORRECT = 30;
const MIN_ACCURACY = 60;

const pool = (db: Db | Tx, mode: TypingMode, key?: string) => db.typingText.findMany({ where: { mode, ...(key && { key }) }, orderBy: { id: 'asc' } });
const pick = <T>(items: T[]): T => {
  if (!items.length) throw new DomainError('NOT_FOUND');
  return items[randomInt(items.length)]!;
};

/** Closes every past qualifying day: the rank of the day becomes season points, exactly once. */
export const settlePrix = async (db: Db, config: EconomyConfig, now = new Date()): Promise<void> => {
  const open = await db.prixStage.findMany({ where: { settled: false, day: { lt: dayKey(now) } }, select: { id: true } });
  for (const stage of open) {
    await db.$transaction(async (tx) => {
      if (!(await tx.prixStage.updateMany({ where: { id: stage.id, settled: false }, data: { settled: true } })).count) return;
      const results = await tx.prixResult.findMany({ where: { stageId: stage.id, bestWpm: { gt: 0 } }, orderBy: [{ bestWpm: 'desc' }, { updatedAt: 'asc' }] });
      for (const [index, result] of results.entries())
        await tx.prixResult.update({ where: { id: result.id }, data: { points: prixPoints(index + 1, config) } });
    });
  }
};
export const getPrixStage = async (db: Db, config: EconomyConfig, now = new Date()) => {
  await settlePrix(db, config, now);
  const day = dayKey(now);
  const saved = await db.prixStage.findUnique({ where: { day }, include: { season: true } });
  if (saved) return saved;
  const year = Number(day.slice(0, 4));
  const texts = await pool(db, 'GRAND_PRIX');
  if (!texts.length) throw new DomainError('NOT_FOUND');
  const season = await db.prixSeason.upsert({ where: { year }, create: { year }, update: {} });
  await db.prixStage.createMany({
    data: [{ seasonId: season.id, number: prixStageNumber(day, config.prix.stages), day, body: texts[dayNumber(day) % texts.length]!.body }],
    skipDuplicates: true,
  });
  return db.prixStage.findUniqueOrThrow({ where: { day }, include: { season: true } });
};

export const getBestWpm = async (db: Db | Tx, userId: string): Promise<number> =>
  (await db.typingResult.aggregate({ where: { userId, ...valid }, _max: { wpm: true } }))._max.wpm ?? 0;

/** Enough random pieces for the fastest typist; two equal ones never follow each other. */
const stream = (pieces: string[], seconds: number, separator: string): string => {
  const chosen: string[] = [];
  const size = () => chosen.reduce((sum, piece) => sum + piece.split(' ').length, 0);
  while (size() < seconds * WORDS_PER_SECOND) {
    const piece = pieces[randomInt(pieces.length)]!;
    if (pieces.length === 1 || piece !== chosen.at(-1)) chosen.push(piece);
  }
  return chosen.join(separator);
};

/** Chooses the text on the server and checks every lock. A Grand Prix attempt is used at the start, so leaving does not return it. */
export const prepareRun = async (
  db: Db,
  userId: string,
  request: RunRequest,
  config: EconomyConfig,
  now = new Date(),
): Promise<Omit<TypingRun, 'id' | 'startedAt'> & { audioKey?: string | null }> => {
  const { mode, key = '' } = request;
  const plain = (text: { id: string; body: string }, seconds: number | null = null) => ({ userId, mode, textId: text.id, text: text.body, seconds });
  switch (mode) {
    case 'STORY': {
      const story = config.typing.stories.find((item) => item.key === key);
      if (!story) throw new DomainError('NOT_FOUND');
      if ((await getBestWpm(db, userId)) < story.wpm) throw new DomainError('LEVEL_TOO_LOW');
      return plain(pick(await pool(db, mode, key)));
    }
    case 'WORDS': {
      const seconds = WORD_SECONDS.find((value) => value === request.seconds);
      if (!seconds) throw new DomainError('INVALID_STATE');
      const text = pick(await pool(db, mode, key));
      return { ...plain(text, seconds), text: stream(text.body.split(/\s+/).filter(Boolean), seconds, ' ') };
    }
    case 'PHRASES': {
      const text = pick(await pool(db, mode, key));
      return { ...plain(text, PHRASE_SECONDS), text: stream(text.body.split('\n').filter(Boolean), PHRASE_SECONDS, ' ') };
    }
    case 'DICTATION': {
      const text = pick(await pool(db, mode, key));
      return { ...plain(text), text: '', audioKey: text.audioKey };
    }
    case 'COURSE':
      return plain(pick(await pool(db, mode, key)));
    case 'RACE': {
      if (key !== 'ghost') return plain(pick(await pool(db, mode)));
      const best = await getGhostRun(db, userId);
      if (!best) throw new DomainError('INVALID_STATE');
      return plain(best.text!);
    }
    case 'GRAND_PRIX': {
      const stage = await getPrixStage(db, config, now);
      return db.$transaction(async (tx) => {
        await lockUser(tx, userId);
        const where = { stageId_userId: { stageId: stage.id, userId } };
        if (((await tx.prixResult.findUnique({ where }))?.attempts ?? 0) >= config.prix.attemptsPerDay) throw new DomainError('ATTEMPT_LIMIT');
        await tx.prixResult.upsert({ where, create: { stageId: stage.id, userId, attempts: 1 }, update: { attempts: { increment: 1 } } });
        return { userId, mode, textId: null, text: stage.body, seconds: null, stageId: stage.id };
      });
    }
  }
};

const getGhostRun = (db: Db, userId: string) =>
  db.typingResult.findFirst({ where: { userId, mode: 'RACE', textId: { not: null }, ...valid }, orderBy: { wpm: 'desc' }, include: { text: true } });
export const getGhost = async (db: Db, userId: string) => {
  const run = await getGhostRun(db, userId);
  return run?.text ? { wpm: run.wpm, timeline: timelineOf(run.text.body, run.log as unknown as Keystroke[]) } : null;
};

export interface RunReport extends TypingMetrics {
  flagged: boolean;
  counted: boolean;
  record: boolean;
  coins: number;
  xp: number;
  /** The dictated text, shown after the run. */
  text: string | null;
}
/** Recomputes everything from the keystrokes. A repeated id changes nothing. */
export const finishRun = async (db: Db, run: TypingRun, log: Keystroke[], config: EconomyConfig, now = new Date()): Promise<RunReport> => {
  const dictated = run.mode === 'DICTATION';
  const text = dictated ? (await db.typingText.findUniqueOrThrow({ where: { id: run.textId! } })).body : run.text;
  const state = replayTyping(text, log, rulesFor(run.mode));
  const spent = log.reduce((sum, [delta]) => sum + delta, 0);
  if (!isComplete(state) && run.seconds === null && !dictated) throw new DomainError('INVALID_STATE');
  const finishedEarly = run.seconds !== null && isComplete(state);
  const ms = run.seconds === null || finishedEarly ? Math.max(1, spent) : run.seconds * 1000;
  const elapsed = now.getTime() - run.startedAt;
  // A timed run must really last its whole time; leaving early does not count.
  if (run.seconds !== null && !finishedEarly && elapsed < ms - 1_500) throw new DomainError('TOO_EARLY');
  const metrics = metricsOf(state, log, ms);
  const flags: string[] = typingFlags(metrics, log);
  if (elapsed < spent - 1_500 && !flags.includes('BAD_TIMING')) flags.push('BAD_TIMING');
  const enough = metrics.correct >= Math.min(MIN_CORRECT, [...text].length * 0.6) && metrics.accuracy >= MIN_ACCURACY;
  const counted = flags.length === 0 && enough;
  return db.$transaction(async (tx) => {
    const { userId } = run;
    await lockUser(tx, userId);
    const before = await getBestWpm(tx, userId);
    const added = await tx.typingResult.createMany({
      data: [
        {
          id: run.id,
          userId,
          mode: run.mode,
          textId: run.textId,
          day: dayKey(new Date(run.startedAt)),
          wpm: metrics.wpm,
          rawWpm: metrics.rawWpm,
          accuracy: metrics.accuracy,
          consistency: metrics.consistency,
          ms,
          log: log as unknown as Prisma.InputJsonValue,
          flags: enough ? flags : [...flags, 'INCOMPLETE'],
        },
      ],
      skipDuplicates: true,
    });
    if (!added.count) throw new DomainError('ALREADY_DONE');
    const report = { ...metrics, flagged: flags.length > 0, counted, record: counted && metrics.wpm > before, text: dictated ? text : null };
    if (!counted) return { ...report, coins: 0, xp: 0 };
    if (run.stageId)
      await tx.prixResult.updateMany({
        where: { stageId: run.stageId, userId, bestWpm: { lt: metrics.wpm }, stage: { settled: false } },
        data: { bestWpm: metrics.wpm },
      });
    const paid = await tx.ledgerEntry.count({ where: { userId, currency: 'XP', sourceType: 'TypingResult', createdAt: { gte: dayStart(now) } } });
    const entry = { userId, reason: 'GAME' as const, key: `typing:${run.id}`, sourceType: 'TypingResult', sourceId: run.id };
    const prize = { coin: config.typing.coinPerRun, xp: config.typing.xpPerRun };
    const earned = paid < config.typing.paidRunsPerDay ? await pay(tx, entry, prize) : { coins: 0, xp: 0 };
    const trio = await trioTask(tx, userId, 'GAME', config, now);
    return { ...report, coins: earned.coins + trio.coins + trio.streakCoins, xp: earned.xp };
  });
};

export interface DayRow {
  userId: string;
  name: string;
  wpm: number;
  accuracy: number;
  rank: number;
}
/** Best valid run of every student, fastest first. Without a day it covers all time. */
export const getTypingTop = (db: Db, mode: TypingMode | null, day: string | null, limit = 10): Promise<DayRow[]> => db.$queryRaw<DayRow[]>`
  SELECT t."userId", u."publicName" AS "name", t."wpm", t."accuracy", (row_number() OVER (ORDER BY t."wpm" DESC, t."accuracy" DESC, t."createdAt"))::int AS "rank"
  FROM (SELECT DISTINCT ON ("userId") "userId", "wpm", "accuracy", "createdAt" FROM "TypingResult"
        WHERE (${mode}::text IS NULL OR "mode"::text = ${mode}) AND (${day}::text IS NULL OR "day" = ${day}) AND "flags" = '{}'
        ORDER BY "userId", "wpm" DESC, "accuracy" DESC, "createdAt") t
  JOIN "User" u ON u."id" = t."userId" AND u."active" AND u."role" = 'STUDENT' ORDER BY "rank" LIMIT ${limit}`;

export interface PrixRow {
  userId: string;
  name: string;
  points: number;
  days: number;
  best: number;
  rank: number;
}
export const getPrixTable = (db: Db, seasonId: string, limit = 50): Promise<PrixRow[]> => db.$queryRaw<PrixRow[]>`
  SELECT r."userId", u."publicName" AS "name", sum(r."points")::int AS "points", count(*)::int AS "days", max(r."bestWpm") AS "best",
         (row_number() OVER (ORDER BY sum(r."points") DESC, max(r."bestWpm") DESC, min(r."createdAt")))::int AS "rank"
  FROM "PrixResult" r JOIN "PrixStage" s ON s."id" = r."stageId" JOIN "User" u ON u."id" = r."userId" AND u."active"
  WHERE s."seasonId" = ${seasonId} AND r."points" > 0 GROUP BY 1, 2 ORDER BY "rank" LIMIT ${limit}`;

/** Course texts whose accuracy and speed goals were reached in one run. */
export const getCourseDone = async (db: Db, userId: string, config: EconomyConfig): Promise<Set<string>> => {
  const rows = await db.typingResult.findMany({
    where: { userId, mode: 'COURSE', accuracy: { gte: config.typing.courseAccuracy }, wpm: { gte: config.typing.courseMinWpm }, ...valid },
    select: { text: { select: { key: true } } },
    distinct: ['textId'],
  });
  return new Set(rows.flatMap((row) => (row.text ? [row.text.key] : [])));
};
export const courseKeys = Array.from({ length: COURSE_LESSONS }, (_, index) => `lesson-${index + 1}`);
