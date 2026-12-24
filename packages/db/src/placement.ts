import { randomInt } from 'node:crypto';
import { CEFR_LEVELS, STEP_FOR_CEFR, nextLevel, placementResult, PLACEMENT_SKILLS, type Cefr, type EconomyConfig, type PlacementStep } from '@voyage/shared';
import { assertTeaches, type Staff } from './access';
import { audit } from './audit';
import type { Db, Tx } from './client';
import { DomainError } from './errors';
import { lockUser } from './ledger';

const logOf = (attempt: { log: unknown }) => attempt.log as PlacementStep[];
/** The closest unused question of the wanted level, with the least asked skill first. */
const choose = async (tx: Tx, log: PlacementStep[]): Promise<string | null> => {
  const wanted = CEFR_LEVELS.indexOf(nextLevel(log));
  const used = new Set(log.map((step) => step.questionId));
  const bank = await tx.placementQuestion.findMany({ where: { active: true }, select: { id: true, level: true, skill: true } });
  const asked = (skill: string) => bank.filter((row) => row.skill === skill && used.has(row.id)).length;
  const free = bank.filter((row) => !used.has(row.id));
  const distance = (row: (typeof bank)[number]) => Math.abs(CEFR_LEVELS.indexOf(row.level) - wanted);
  const nearest = Math.min(...free.map(distance));
  const near = free.filter((row) => distance(row) === nearest);
  const skill = PLACEMENT_SKILLS.filter((key) => near.some((row) => row.skill === key)).sort((a, b) => asked(a) - asked(b))[0];
  const fitting = near.filter((row) => row.skill === skill);
  return fitting.length ? fitting[randomInt(fitting.length)]!.id : null;
};
const finish = async (tx: Tx, userId: string, attemptId: string, log: PlacementStep[], now: Date) => {
  const result = placementResult(log);
  await tx.placementAttempt.update({ where: { id: attemptId }, data: { log: log as object[], currentId: null, result, finishedAt: now } });
  const { level } = await tx.user.findUniqueOrThrow({ where: { id: userId }, select: { level: true } });
  await tx.user.update({ where: { id: userId }, data: { cefr: result, placement: 'DONE', level: Math.max(level, STEP_FOR_CEFR[result]) } });
  return result;
};
const view = async (tx: Db | Tx, attempt: { currentId: string | null; log: unknown; result: Cefr | null }, config: EconomyConfig) => {
  const question = attempt.currentId
    ? await tx.placementQuestion.findUnique({ where: { id: attempt.currentId }, select: { id: true, skill: true, passage: true, prompt: true, options: true } })
    : null;
  return { number: logOf(attempt).length + (question ? 1 : 0), total: config.placement.questions, question, result: attempt.result };
};
export type PlacementView = Awaited<ReturnType<typeof view>>;

/** Continues an unfinished run. The test is open only while the account still needs a level. */
export const openPlacement = (db: Db, userId: string, config: EconomyConfig) =>
  db.$transaction(async (tx) => {
    await lockUser(tx, userId);
    const { placement } = await tx.user.findUniqueOrThrow({ where: { id: userId }, select: { placement: true } });
    if (placement !== 'NEEDED') throw new DomainError('ALREADY_DONE');
    const open = await tx.placementAttempt.findFirst({ where: { userId, finishedAt: null }, orderBy: { createdAt: 'desc' } });
    if (open) return view(tx, open, config);
    const currentId = await choose(tx, []);
    if (!currentId) throw new DomainError('NOT_FOUND');
    return view(tx, await tx.placementAttempt.create({ data: { userId, currentId } }), config);
  });

/** The answer counts only for the question that the server asked, so a repeated request changes nothing. */
export const answerPlacement = (db: Db, userId: string, questionId: string, option: number, config: EconomyConfig, now = new Date()) =>
  db.$transaction(async (tx) => {
    await lockUser(tx, userId);
    const attempt = await tx.placementAttempt.findFirst({ where: { userId, finishedAt: null }, orderBy: { createdAt: 'desc' } });
    if (!attempt) throw new DomainError('NOT_FOUND');
    if (attempt.currentId !== questionId) return view(tx, attempt, config);
    const question = await tx.placementQuestion.findUniqueOrThrow({ where: { id: questionId } });
    const log = [...logOf(attempt), { questionId, level: question.level, correct: option === question.answer }];
    const currentId = log.length < config.placement.questions ? await choose(tx, log) : null;
    if (currentId) return view(tx, await tx.placementAttempt.update({ where: { id: attempt.id }, data: { log: log as object[], currentId } }), config);
    return view(tx, { log, currentId: null, result: await finish(tx, userId, attempt.id, log, now) }, config);
  });

/** A teacher may set the level by hand, skip the test or ask for a new one. */
export const overrideLevel = (db: Db, staff: Staff, userId: string, change: { cefr: Cefr } | 'SKIP' | 'REPEAT') =>
  db.$transaction(async (tx) => {
    await assertTeaches(tx, staff, userId);
    const before = await tx.user.findUniqueOrThrow({ where: { id: userId }, select: { cefr: true, placement: true, level: true } });
    const data =
      change === 'SKIP'
        ? { placement: 'SKIPPED' as const }
        : change === 'REPEAT'
          ? { placement: 'NEEDED' as const }
          : { placement: 'DONE' as const, cefr: change.cefr, level: Math.max(before.level, STEP_FOR_CEFR[change.cefr]) };
    await tx.placementAttempt.updateMany({ where: { userId, finishedAt: null }, data: { finishedAt: new Date(), currentId: null } });
    await tx.user.update({ where: { id: userId }, data });
    await audit(tx, { actorId: staff.id, action: 'PLACEMENT', targetType: 'User', targetId: userId, before, after: data });
  });
