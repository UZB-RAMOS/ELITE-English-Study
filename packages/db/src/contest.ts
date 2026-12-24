import { randomInt } from 'node:crypto';
import { isAllowedLink, searchKey, TITLES, type Cefr, type EconomyConfig, type TeamRole } from '@voyage/shared';
import { isStaff, type Staff } from './access';
import { audit } from './audit';
import { assertClean } from './blog';
import type { Db, Tx } from './client';
import { DomainError } from './errors';
import type { ContestPhase } from './generated/prisma/enums';
import { lockUser, postLedger } from './ledger';
import { notify } from './notifications';

const inPhase = async (tx: Tx, contestId: string, ...phases: ContestPhase[]) => {
  const contest = await tx.contest.findUnique({ where: { id: contestId } });
  if (!contest) throw new DomainError('NOT_FOUND');
  if (!phases.includes(contest.phase)) throw new DomainError('INVALID_STATE');
  return contest;
};
const lockTeam = async (tx: Tx, teamId: string) => {
  await tx.$queryRaw`SELECT 1 FROM "Team" WHERE "id" = ${teamId} FOR UPDATE`;
  return tx.team.findUniqueOrThrow({ where: { id: teamId }, include: { members: { orderBy: { createdAt: 'asc' } } } });
};
/** The caller's team in this contest, with the rows locked. */
const myTeam = async (tx: Tx, eventId: string, userId: string, captain: boolean) => {
  const seat = await tx.teamMember.findUnique({ where: { eventId_userId: { eventId, userId } } });
  if (!seat) throw new DomainError('NOT_FOUND');
  if (captain && !seat.captain) throw new DomainError('NOT_ALLOWED');
  return lockTeam(tx, seat.teamId);
};
const inviteCode = async (tx: Tx) => {
  for (;;) {
    const code = String(randomInt(100_000, 1_000_000));
    if (!(await tx.team.count({ where: { inviteCode: code } }))) return code;
  }
};
const sit = async (tx: Tx, seat: { eventId: string; teamId: string; userId: string; role: TeamRole; captain: boolean }) => {
  await tx.teamMember.create({ data: seat });
  // Whoever has a team is no longer looking for one.
  await tx.soloProfile.deleteMany({ where: { eventId: seat.eventId, userId: seat.userId } });
  await tx.teamInvitation.updateMany({
    where: { userId: seat.userId, state: 'PENDING', teamId: { not: seat.teamId }, team: { eventId: seat.eventId } },
    data: { state: 'DECLINED' },
  });
};
const assertFree = async (tx: Tx, eventId: string, userId: string) => {
  if (await tx.teamMember.count({ where: { eventId, userId } })) throw new DomainError('ALREADY_DONE');
};
const branchOf = async (tx: Tx, userId: string) => {
  const user = await tx.user.findUniqueOrThrow({ where: { id: userId }, select: { branchId: true, publicName: true } });
  if (!user.branchId) throw new DomainError('NOT_ALLOWED');
  return { branchId: user.branchId, publicName: user.publicName };
};

/** Contests for one person: the entry is a confirmed team of one. */
export const enterSolo = (db: Db, userId: string, contestId: string) =>
  db.$transaction(async (tx) => {
    await lockUser(tx, userId);
    const contest = await inPhase(tx, contestId, 'REGISTRATION');
    if (contest.minTeam > 1) throw new DomainError('TEAM_TOO_SMALL');
    await assertFree(tx, contestId, userId);
    const { branchId, publicName } = await branchOf(tx, userId);
    const team = await tx.team.create({
      data: { eventId: contestId, branchId, name: publicName, nameKey: `solo:${userId}`, solo: true, confirmed: true, inviteCode: await inviteCode(tx) },
    });
    await sit(tx, { eventId: contestId, teamId: team.id, userId, role: 'CAPTAIN', captain: true });
    return { id: team.id };
  });

export interface NewTeam {
  contestId: string;
  name: string;
  motto: string;
  role: TeamRole;
}
export const createTeam = (db: Db, userId: string, { role, contestId: eventId, name, motto }: NewTeam) =>
  db.$transaction(async (tx) => {
    await lockUser(tx, userId);
    const contest = await inPhase(tx, eventId, 'REGISTRATION');
    if (contest.maxTeam < 2) throw new DomainError('INVALID_STATE');
    await assertFree(tx, eventId, userId);
    await assertClean(tx, `${name}\n${motto}`);
    const nameKey = searchKey(name);
    if (await tx.team.count({ where: { eventId, nameKey } })) throw new DomainError('NAME_TAKEN');
    const { branchId } = await branchOf(tx, userId);
    const team = await tx.team.create({ data: { eventId, branchId, name, nameKey, motto, inviteCode: await inviteCode(tx) } });
    await sit(tx, { eventId, teamId: team.id, userId, role, captain: true });
    return { id: team.id };
  });

const enter = async (tx: Tx, contest: { id: string; maxTeam: number }, teamId: string, userId: string, role: TeamRole) => {
  await assertFree(tx, contest.id, userId);
  const team = await lockTeam(tx, teamId);
  if (team.confirmed) throw new DomainError('INVALID_STATE');
  if (team.members.length >= contest.maxTeam) throw new DomainError('NO_PLACES');
  await sit(tx, { eventId: contest.id, teamId, userId, role, captain: false });
};
export const joinTeam = (db: Db, userId: string, contestId: string, code: string, role: TeamRole) =>
  db.$transaction(async (tx) => {
    await lockUser(tx, userId);
    const contest = await inPhase(tx, contestId, 'REGISTRATION');
    const team = await tx.team.findFirst({ where: { eventId: contestId, inviteCode: code }, select: { id: true } });
    if (!team) throw new DomainError('NOT_FOUND');
    await enter(tx, contest, team.id, userId, role);
  });

/** The roster is open only during registration. The last member to leave removes the team. */
export const leaveTeam = (db: Db, userId: string, contestId: string) =>
  db.$transaction(async (tx) => {
    await lockUser(tx, userId);
    await inPhase(tx, contestId, 'REGISTRATION');
    const team = await myTeam(tx, contestId, userId, false);
    const me = team.members.find((member) => member.userId === userId)!;
    if (me.captain && team.members.length > 1) throw new DomainError('NOT_ALLOWED');
    await tx.teamMember.delete({ where: { id: me.id } });
    if (team.members.length > 1) {
      await tx.team.update({ where: { id: team.id }, data: { confirmed: false } });
      return;
    }
    await tx.teamInvitation.deleteMany({ where: { teamId: team.id } });
    await tx.team.delete({ where: { id: team.id } });
  });
export const passCaptaincy = (db: Db, userId: string, contestId: string, memberId: string) =>
  db.$transaction(async (tx) => {
    await inPhase(tx, contestId, 'REGISTRATION', 'EVENT_DAY');
    const team = await myTeam(tx, contestId, userId, true);
    if (memberId === userId || !team.members.some((member) => member.userId === memberId)) throw new DomainError('NOT_FOUND');
    await tx.teamMember.updateMany({ where: { teamId: team.id }, data: { captain: false } });
    await tx.teamMember.updateMany({ where: { teamId: team.id, userId: memberId }, data: { captain: true } });
  });
export const confirmTeam = (db: Db, userId: string, contestId: string) =>
  db.$transaction(async (tx) => {
    const contest = await inPhase(tx, contestId, 'REGISTRATION');
    const team = await myTeam(tx, contestId, userId, true);
    if (team.members.length < contest.minTeam) throw new DomainError('TEAM_TOO_SMALL');
    await tx.team.update({ where: { id: team.id }, data: { confirmed: true } });
  });
export const chooseTopic = (db: Db, userId: string, contestId: string, topicId: string) =>
  db.$transaction(async (tx) => {
    await inPhase(tx, contestId, 'REGISTRATION', 'EVENT_DAY');
    const team = await myTeam(tx, contestId, userId, true);
    if (!(await tx.contestTopic.count({ where: { id: topicId, eventId: contestId } }))) throw new DomainError('NOT_FOUND');
    await tx.team.update({ where: { id: team.id }, data: { topicId } });
  });

export const saveSolo = (db: Db, userId: string, contestId: string, input: { role: TeamRole; level: Cefr; notes: string }) =>
  db.$transaction(async (tx) => {
    await lockUser(tx, userId);
    const contest = await inPhase(tx, contestId, 'REGISTRATION');
    if (contest.maxTeam < 2) throw new DomainError('INVALID_STATE');
    await assertFree(tx, contestId, userId);
    await assertClean(tx, input.notes);
    const where = { eventId_userId: { eventId: contestId, userId } };
    await tx.soloProfile.upsert({ where, create: { eventId: contestId, userId, ...input }, update: input });
  });
export const removeSolo = async (db: Db, userId: string, contestId: string) => {
  await db.soloProfile.deleteMany({ where: { userId, eventId: contestId, event: { phase: 'REGISTRATION' } } });
};

/** Captains invite only students who put themselves on the list. */
export const inviteToTeam = (db: Db, captainId: string, contestId: string, userId: string) =>
  db.$transaction(async (tx) => {
    const contest = await inPhase(tx, contestId, 'REGISTRATION');
    const team = await myTeam(tx, contestId, captainId, true);
    if (team.confirmed) throw new DomainError('INVALID_STATE');
    if (team.members.length >= contest.maxTeam) throw new DomainError('NO_PLACES');
    const solo = await tx.soloProfile.findUnique({ where: { eventId_userId: { eventId: contestId, userId } } });
    if (!solo) throw new DomainError('NOT_FOUND');
    const added = await tx.teamInvitation.createMany({ data: [{ teamId: team.id, userId, role: solo.role }], skipDuplicates: true });
    if (!added.count) throw new DomainError('ALREADY_DONE');
    const href = `/contests/${contest.slug}?tab=team`;
    await notify(tx, { userId, type: 'CONTEST', params: { state: 'INVITED', name: team.name }, href, key: `team:${team.id}:${userId}` });
  });
export const answerInvitation = (db: Db, userId: string, invitationId: string, accept: boolean) =>
  db.$transaction(async (tx) => {
    await lockUser(tx, userId);
    const row = await tx.teamInvitation.findFirst({ where: { id: invitationId, userId, state: 'PENDING' }, include: { team: true } });
    if (!row) throw new DomainError('NOT_FOUND');
    const contest = await inPhase(tx, row.team.eventId, 'REGISTRATION');
    if (accept) await enter(tx, contest, row.teamId, userId, row.role as TeamRole);
    await tx.teamInvitation.update({ where: { id: row.id }, data: { state: accept ? 'ACCEPTED' : 'DECLINED' } });
  });

export interface SubmissionInput {
  title: string;
  description: string;
  link: string | null;
  audio: { key: string; mime: string } | null;
  images: string[];
}
interface Version {
  version: number;
  at: string;
  by: string;
  title: string;
}
/** Any member can edit until the deadline; every save is a version, so nobody's work is lost silently. */
export const saveSubmission = (db: Db, userId: string, contestId: string, input: SubmissionInput, final: boolean, now = new Date()) =>
  db.$transaction(async (tx) => {
    const contest = await inPhase(tx, contestId, 'EVENT_DAY');
    if (now > contest.endsAt) throw new DomainError('TOO_LATE');
    const team = await myTeam(tx, contestId, userId, final);
    if (input.link && !isAllowedLink(input.link)) throw new DomainError('TEXT_REJECTED');
    await assertClean(tx, `${input.title}\n${input.description}`);
    const before = await tx.contestSubmission.findUnique({ where: { teamId: team.id } });
    const audio = input.audio ?? (before?.audioKey ? { key: before.audioKey, mime: before.audioMime ?? '' } : null);
    if (final) {
      if (!team.topicId && (await tx.contestTopic.count({ where: { eventId: contestId } }))) throw new DomainError('TOPIC_NEEDED');
      if (contest.kind === 'VIDEO' && !input.link) throw new DomainError('MATERIAL_NEEDED');
      if (contest.kind === 'SPEAKING' && !input.link && !audio) throw new DomainError('MATERIAL_NEEDED');
    }
    const { publicName } = await tx.user.findUniqueOrThrow({ where: { id: userId }, select: { publicName: true } });
    const version = (before?.version ?? 0) + 1;
    const entry: Version = { version, at: now.toISOString(), by: publicName, title: input.title };
    const history = [...((before?.history ?? []) as unknown as Version[]), entry].slice(-50);
    const data = {
      title: input.title,
      description: input.description,
      link: input.link,
      images: input.images,
      audioKey: audio?.key ?? null,
      audioMime: audio?.mime ?? null,
      version,
      history: history as object[],
      ...(final && { submittedAt: now }),
    };
    await tx.contestSubmission.upsert({ where: { teamId: team.id }, create: { teamId: team.id, ...data }, update: data });
    return { version };
  });

/** One vote per student in a contest; it can be moved to another team while the voting is open. */
export const voteFor = (db: Db, userId: string, teamId: string) =>
  db.$transaction(async (tx) => {
    await lockUser(tx, userId);
    const team = await tx.team.findFirst({
      where: { id: teamId, submission: { submittedAt: { not: null } } },
      include: { event: true, members: { where: { userId } } },
    });
    if (!team) throw new DomainError('NOT_FOUND');
    if (team.event.phase !== 'VOTING') throw new DomainError('INVALID_STATE');
    if (team.members.length) throw new DomainError('NOT_ALLOWED');
    await tx.vote.upsert({
      where: { eventId_userId: { eventId: team.eventId, userId } },
      create: { eventId: team.eventId, userId, teamId },
      update: { teamId },
    });
  });

const assertRuns = (staff: Staff) => {
  if (staff.role !== 'SUPER_ADMIN' && staff.role !== 'BRANCH_ADMIN') throw new DomainError('NOT_ALLOWED');
};
export const confirmTeamByStaff = (db: Db, staff: Staff, teamId: string, confirmed: boolean) =>
  db.$transaction(async (tx) => {
    assertRuns(staff);
    const team = await lockTeam(tx, teamId);
    if (staff.role !== 'SUPER_ADMIN' && team.branchId !== staff.branchId) throw new DomainError('NOT_ALLOWED');
    await tx.team.update({ where: { id: teamId }, data: { confirmed } });
    const change = { before: { confirmed: team.confirmed }, after: { confirmed } };
    await audit(tx, { actorId: staff.id, action: 'TEAM_CONFIRM', targetType: 'Team', targetId: teamId, ...change });
  });
/** Results are opened only by `publishResults`, because that step pays the prizes. */
export const setContestPhase = (db: Db, staff: Staff, contestId: string, phase: Exclude<ContestPhase, 'RESULTS'>) =>
  db.$transaction(async (tx) => {
    assertRuns(staff);
    const contest = await tx.contest.findUnique({ where: { id: contestId } });
    if (!contest) throw new DomainError('NOT_FOUND');
    if (contest.phase === 'RESULTS') throw new DomainError('INVALID_STATE');
    await tx.contest.update({ where: { id: contestId }, data: { phase } });
    const change = { before: { phase: contest.phase }, after: { phase } };
    await audit(tx, { actorId: staff.id, action: 'CONTEST_PHASE', targetType: 'Contest', targetId: contestId, ...change });
  });
export const scoreTeam = (db: Db, staff: Staff, teamId: string, score: number) =>
  db.$transaction(async (tx) => {
    if (!isStaff(staff.role)) throw new DomainError('NOT_ALLOWED');
    const team = await tx.team.findUnique({ where: { id: teamId }, include: { event: { select: { phase: true } } } });
    if (!team) throw new DomainError('NOT_FOUND');
    if (team.event.phase !== 'VOTING') throw new DomainError('INVALID_STATE');
    await tx.team.update({ where: { id: teamId }, data: { score } });
    await audit(tx, { actorId: staff.id, action: 'TEAM_SCORE', targetType: 'Team', targetId: teamId, before: { score: team.score }, after: { score } });
  });

const CODE = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
export const certificateCode = (): string => Array.from({ length: 12 }, () => CODE[randomInt(CODE.length)]).join('');
/** What a certificate says, in three languages. Stored with the certificate, so later edits of the contest do not change it. */
export interface CertificateBody {
  team: string | null;
  place: number;
  contest: { titleUz: string; titleRu: string; titleEn: string };
  topic: { titleUz: string; titleRu: string; titleEn: string } | null;
}
/** Ranks the teams, pays every member of the prize places and writes the certificates. It can succeed only once. */
export const publishResults = (db: Db, staff: Staff, contestId: string, config: EconomyConfig, now = new Date()) =>
  db.$transaction(
    async (tx) => {
      assertRuns(staff);
      const changed = await tx.contest.updateMany({ where: { id: contestId, phase: 'VOTING' }, data: { phase: 'RESULTS' } });
      if (!changed.count) throw new DomainError('INVALID_STATE');
      const { titleUz, titleRu, titleEn, slug, prizes } = await tx.contest.findUniqueOrThrow({ where: { id: contestId } });
      const teams = await tx.team.findMany({
        where: { eventId: contestId, submission: { submittedAt: { not: null } } },
        include: { members: true, topic: { select: TITLES } },
      });
      if (!teams.length || teams.some((team) => team.score === null)) throw new DomainError('SCORES_MISSING');
      const payouts = prizes.length ? prizes : config.contest.prizes;
      for (const team of teams) {
        const place = 1 + teams.filter((other) => other.score! > team.score!).length;
        const prize = payouts[place - 1] ?? 0;
        const body: CertificateBody = { team: team.solo ? null : team.name, place, contest: { titleUz, titleRu, titleEn }, topic: team.topic };
        await tx.team.update({ where: { id: team.id }, data: { place } });
        for (const { userId } of [...team.members].sort((a, b) => (a.userId < b.userId ? -1 : 1))) {
          const source = { sourceType: 'Team', sourceId: team.id, key: `contest:${contestId}:${userId}` };
          await postLedger(tx, { userId, currency: 'COIN', amount: prize, reason: 'CONTEST', ...source });
          await tx.certificate.create({ data: { userId, code: certificateCode(), title: titleUz, body: JSON.stringify(body), issuedAt: now } });
          const params = { state: 'RESULTS', name: team.name, place, coins: prize };
          await notify(tx, { userId, type: 'CONTEST', params, href: `/contests/${slug}?tab=results`, key: `contest-results:${contestId}:${userId}` });
        }
      }
      await audit(tx, { actorId: staff.id, action: 'CONTEST_RESULTS', targetType: 'Contest', targetId: contestId, after: { teams: teams.length } });
    },
    { timeout: 60_000 },
  );
