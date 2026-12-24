import { randomUUID } from 'node:crypto';
import { economyConfig as eco } from '@voyage/shared';
import { afterAll, expect, inject, it } from 'vitest';
import {
  answerInvitation,
  canReadFile,
  chooseTopic,
  confirmTeam,
  createTeam,
  enterSolo,
  erasePerson,
  expiredEntryVoices,
  forgetEntryVoice,
  getBalances,
  inviteToTeam,
  joinTeam,
  leaveTeam,
  passCaptaincy,
  publishResults,
  saveSolo,
  saveSubmission,
  scoreTeam,
  setContestPhase,
  voteFor,
  type CertificateBody,
} from '../src';
import { open } from './world';

const { db, user, branch, titles } = open(inject('databaseUrl'));
afterAll(() => db.$disconnect());
const work = { title: 'Our city', description: 'A short film', link: 'https://youtu.be/abc', audio: null, images: [] };
const contest = (extra: object) =>
  db.contest.create({
    data: {
      slug: randomUUID(),
      kind: 'VIDEO',
      ...titles('Contest'),
      startsAt: new Date(Date.now() + 1e7),
      endsAt: new Date(Date.now() + 2e7),
      topics: { create: { order: 1, ...titles('Topic') } },
      ...extra,
    },
    include: { topics: true },
  });

it('runs a whole team contest: teams, invitations, topic, submission, voting and prizes exactly once', async () => {
  const home = await branch();
  const { id, topics } = await contest({ minTeam: 2, maxTeam: 4 });
  const student = () => user('STUDENT', home.id);
  const [captain, b, c, d, rival, e, admin] = [
    await student(),
    await student(),
    await student(),
    await student(),
    await student(),
    await student(),
    await user('SUPER_ADMIN'),
  ];
  const team = { contestId: id, name: 'Yulduz', motto: 'Olgʻa', role: 'SPEAKER' as const };
  const { id: teamId } = await createTeam(db, captain.id, team);
  await expect(createTeam(db, captain.id, { ...team, name: 'Boshqa' })).rejects.toMatchObject({ code: 'ALREADY_DONE' });
  await expect(createTeam(db, rival.id, { ...team, name: 'YULDUZ' })).rejects.toMatchObject({ code: 'NAME_TAKEN' });
  await expect(enterSolo(db, rival.id, id)).rejects.toMatchObject({ code: 'TEAM_TOO_SMALL' });
  const { inviteCode: code } = await db.team.findUniqueOrThrow({ where: { id: teamId } });
  expect(code).toMatch(/^\d{6}$/);
  await expect(confirmTeam(db, captain.id, id)).rejects.toMatchObject({ code: 'TEAM_TOO_SMALL' });
  await joinTeam(db, b.id, id, code, 'WRITER');
  // Two students and one invited student race for the last two places.
  await saveSolo(db, c.id, id, { role: 'SPEAKER', level: 'A2', notes: 'I like talking' });
  await inviteToTeam(db, captain.id, id, c.id);
  const invitation = await db.teamInvitation.findFirstOrThrow({ where: { userId: c.id } });
  const race = await Promise.allSettled([
    answerInvitation(db, c.id, invitation.id, true),
    joinTeam(db, d.id, id, code, 'EDITOR'),
    joinTeam(db, e.id, id, code, 'EDITOR'),
  ]);
  expect(race.filter((item) => item.status === 'fulfilled')).toHaveLength(2);
  expect(await db.teamMember.count({ where: { teamId } })).toBe(4);
  await expect(leaveTeam(db, captain.id, id)).rejects.toMatchObject({ code: 'NOT_ALLOWED' });
  await expect(chooseTopic(db, b.id, id, topics[0]!.id)).rejects.toMatchObject({ code: 'NOT_ALLOWED' });
  await confirmTeam(db, captain.id, id);
  await passCaptaincy(db, captain.id, id, b.id);
  await expect(saveSubmission(db, b.id, id, work, false)).rejects.toMatchObject({ code: 'INVALID_STATE' });
  const { id: second } = await createTeam(db, rival.id, { ...team, name: 'Ikkinchi' });

  await expect(setContestPhase(db, await user('TEACHER'), id, 'EVENT_DAY')).rejects.toMatchObject({ code: 'NOT_ALLOWED' });
  await setContestPhase(db, admin, id, 'EVENT_DAY');
  await expect(leaveTeam(db, captain.id, id)).rejects.toMatchObject({ code: 'INVALID_STATE' });
  expect(await saveSubmission(db, captain.id, id, work, false)).toEqual({ version: 1 });
  await expect(saveSubmission(db, captain.id, id, work, true)).rejects.toMatchObject({ code: 'NOT_ALLOWED' });
  await expect(saveSubmission(db, b.id, id, { ...work, link: 'https://evil.example' }, false)).rejects.toMatchObject({ code: 'TEXT_REJECTED' });
  await expect(saveSubmission(db, b.id, id, work, true)).rejects.toMatchObject({ code: 'TOPIC_NEEDED' });
  await chooseTopic(db, b.id, id, topics[0]!.id);
  await expect(saveSubmission(db, b.id, id, { ...work, link: null }, true)).rejects.toMatchObject({ code: 'MATERIAL_NEEDED' });
  expect(await saveSubmission(db, b.id, id, work, true)).toEqual({ version: 2 });
  await expect(saveSubmission(db, b.id, id, work, true, new Date(Date.now() + 3e7))).rejects.toMatchObject({ code: 'TOO_LATE' });

  await setContestPhase(db, admin, id, 'VOTING');
  await expect(voteFor(db, captain.id, teamId)).rejects.toMatchObject({ code: 'NOT_ALLOWED' });
  await expect(voteFor(db, rival.id, second)).rejects.toMatchObject({ code: 'NOT_FOUND' });
  await voteFor(db, rival.id, teamId);
  await voteFor(db, rival.id, teamId);
  expect(await db.vote.count({ where: { teamId } })).toBe(1);
  await expect(publishResults(db, admin, id, eco)).rejects.toMatchObject({ code: 'SCORES_MISSING' });
  expect((await db.contest.findUniqueOrThrow({ where: { id } })).phase).toBe('VOTING');
  await scoreTeam(db, admin, teamId, 90);
  const published = await Promise.allSettled([publishResults(db, admin, id, eco), publishResults(db, admin, id, eco)]);
  expect(published.filter((item) => item.status === 'fulfilled')).toHaveLength(1);
  expect((await getBalances(db, captain.id)).COIN).toBe(eco.contest.prizes[0]);
  expect((await getBalances(db, rival.id)).COIN).toBe(0);
  const certificate = await db.certificate.findFirstOrThrow({ where: { userId: b.id } });
  expect(JSON.parse(certificate.body) as CertificateBody).toMatchObject({ team: 'Yulduz', place: 1, contest: { titleEn: 'Contest' } });
});

it('a solo contest takes one person, accepts a voice and pays its own prizes', async () => {
  const home = await branch();
  const { id, topics } = await contest({ kind: 'SPEAKING', prizes: [70] });
  const [a, admin] = [await user('STUDENT', home.id), await user('SUPER_ADMIN')];
  await expect(createTeam(db, a.id, { contestId: id, name: 'X', motto: '', role: 'SPEAKER' })).rejects.toMatchObject({ code: 'INVALID_STATE' });
  const { id: teamId } = await enterSolo(db, a.id, id);
  await expect(enterSolo(db, a.id, id)).rejects.toMatchObject({ code: 'ALREADY_DONE' });
  await chooseTopic(db, a.id, id, topics[0]!.id);
  await setContestPhase(db, admin, id, 'EVENT_DAY');
  await expect(saveSubmission(db, a.id, id, { ...work, link: null }, true)).rejects.toMatchObject({ code: 'MATERIAL_NEEDED' });
  await saveSubmission(db, a.id, id, { ...work, link: null, audio: { key: 'k', mime: 'audio/webm' } }, true);
  await setContestPhase(db, admin, id, 'VOTING');
  await scoreTeam(db, admin, teamId, 50);
  await publishResults(db, admin, id, eco);
  expect((await getBalances(db, a.id)).COIN).toBe(70);
});

it('a contest voice is heard by the team and its teachers only, ends with the retention time and leaves with its owner', async () => {
  const home = await branch();
  const { id, topics } = await contest({ kind: 'SPEAKING' });
  const [a, b, stranger, teacher, admin] = [
    await user('STUDENT', home.id),
    await user('STUDENT', home.id),
    await user('STUDENT', home.id),
    await user('TEACHER', home.id),
    await user('SUPER_ADMIN'),
  ];
  const enter = async (userId: string) => {
    await enterSolo(db, userId, id);
    await chooseTopic(db, userId, id, topics[0]!.id);
  };
  await enter(a.id);
  await enter(b.id);
  await setContestPhase(db, admin, id, 'EVENT_DAY');
  const key = (userId: string) => `${userId}/voice.webm`;
  for (const { id: userId } of [a, b]) await saveSubmission(db, userId, id, { ...work, audio: { key: key(userId), mime: 'audio/webm' } }, true);

  expect(await canReadFile(db, a, key(a.id))).toBe(true);
  expect(await canReadFile(db, admin, key(a.id))).toBe(true);
  // A teacher of the same school who does not lead the group of this student is a stranger too.
  for (const other of [b, stranger, teacher]) expect(await canReadFile(db, other, key(a.id))).toBe(false);
  // Voting makes the work public, but not the recording.
  await setContestPhase(db, admin, id, 'VOTING');
  expect(await canReadFile(db, stranger, key(a.id))).toBe(false);

  const later = new Date(Date.now() + 91 * 86_400_000);
  const mine = async (now?: Date) => (await expiredEntryVoices(db, 90, now, 1_000)).filter((row) => row.audioKey === key(a.id));
  expect(await mine()).toEqual([]);
  const [old] = await mine(later);
  await forgetEntryVoice(db, old!.id);
  expect(await mine(later)).toEqual([]);
  expect(await canReadFile(db, a, key(a.id))).toBe(false);

  expect(await erasePerson(db, admin, b.id)).toContain(key(b.id));
  expect(await canReadFile(db, admin, key(b.id))).toBe(false);
});
