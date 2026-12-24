import { randomBytes } from 'node:crypto';
import { publicNameOf, type NameMode } from '@voyage/shared';
import { assertSuper, type Staff } from './access';
import { audit } from './audit';
import { assertClean } from './blog';
import type { Db } from './client';
import { DomainError } from './errors';
import { notify } from './notifications';

export interface PrivacyInput {
  nameMode: NameMode;
  nickname: string | null;
  publicProfile: boolean;
}
/** The one place that changes what other students see. The stored public name always follows the choice. */
export const savePrivacy = (db: Db, userId: string, input: PrivacyInput) =>
  db.$transaction(async (tx) => {
    const { name, surname } = await tx.user.findUniqueOrThrow({ where: { id: userId }, select: { name: true, surname: true } });
    const nickname = input.nickname?.trim() || null;
    if (input.nameMode === 'NICKNAME' && !nickname) throw new DomainError('INVALID_STATE');
    if (nickname) await assertClean(tx, nickname);
    const publicName = publicNameOf({ name, surname, nameMode: input.nameMode, nickname });
    await tx.user.update({ where: { id: userId }, data: { ...input, nickname, publicName } });
    return { publicName };
  });

export const requestData = async (db: Db, userId: string, kind: 'EXPORT' | 'DELETE') => {
  if (await db.dataRequest.count({ where: { userId, kind, state: 'OPEN' } })) throw new DomainError('ALREADY_DONE');
  return db.dataRequest.create({ data: { userId, kind }, select: { id: true } });
};
export const closeDataRequest = (db: Db, staff: Staff, id: string, state: 'DONE' | 'DECLINED') =>
  db.$transaction(async (tx) => {
    assertSuper(staff);
    const changed = await tx.dataRequest.updateMany({ where: { id, state: 'OPEN' }, data: { state, handledById: staff.id } });
    if (!changed.count) throw new DomainError('INVALID_STATE');
    const { userId, kind } = await tx.dataRequest.findUniqueOrThrow({ where: { id } });
    await audit(tx, { actorId: staff.id, action: state, targetType: 'DataRequest', targetId: id, after: { kind } });
    await notify(tx, { userId, type: 'MODERATION', params: { state: `DATA_${state}` }, href: '/profile', key: `data:${id}` });
  });

const PERSON = {
  branch: true,
  enrollments: { include: { group: { select: { code: true } } } },
  attendances: true,
  lessonCompletions: true,
  quizAttempts: true,
  homeworkSubmissions: true,
  surveyResponses: true,
  extraClasses: true,
  elementViews: true,
  wordReviews: { include: { word: { select: { lemma: true } } } },
  reviewSessions: true,
  listeningAttempts: true,
  recordings: true,
  writings: true,
  placementAttempts: true,
  seasonResults: true,
  dataRequests: true,
  parents: { select: { createdAt: true } },
  wallets: true,
  ledgerEntrys: true,
  streakState: true,
  themeUnlocks: true,
  typingResults: true,
  battleParticipants: true,
  gameSessions: true,
  playDays: true,
  posts: true,
  comments: true,
  teamMembers: true,
  certificates: true,
  eventRegistrations: true,
  clubRegistrations: true,
  purchases: true,
  heroLoadout: true,
  payments: true,
  subscription: true,
  notifications: true,
  bugReports: true,
  aiMessages: true,
  userAchievements: true,
} as const;
/** Everything the platform stores about one person: for the person's own download or for a request handled by an admin. */
export const exportPerson = async (db: Db, reader: Staff, userId: string) => {
  if (reader.id !== userId) assertSuper(reader);
  const person = await db.user.findUnique({ where: { id: userId }, omit: { passwordHash: true }, include: PERSON });
  if (!person) throw new DomainError('NOT_FOUND');
  await audit(db, { actorId: reader.id, action: 'EXPORT', targetType: 'User', targetId: userId });
  return person;
};

/**
 * Removes what identifies a person. Ledger and payment rows stay, because accounting needs them, but name nobody.
 * Returns the keys of private files; the caller deletes them from the storage.
 */
export const erasePerson = (db: Db, staff: Staff, userId: string): Promise<string[]> =>
  db.$transaction(async (tx) => {
    const person = await tx.user.findUnique({ where: { id: userId }, select: { role: true } });
    if (!person) throw new DomainError('NOT_FOUND');
    if (staff.role !== 'SUPER_ADMIN' || person.role !== 'STUDENT') throw new DomainError('NOT_ALLOWED');
    const mine = { where: { userId } };
    const files = [
      ...(await tx.recording.findMany(mine)).flatMap((row) => [row.fileKey, row.replyKey]),
      ...(await tx.homeworkSubmission.findMany(mine)).flatMap((row) => [row.fileKey, row.audioKey]),
      ...(await tx.writing.findMany(mine)).map((row) => row.replyKey),
      ...(await tx.bugReport.findMany(mine)).map((row) => row.fileKey),
      ...(await tx.postMedia.findMany({ where: { post: { userId } } })).map((row) => row.fileKey),
    ].filter((key) => key !== null);
    // A file key starts with the id of the person who uploaded it, also inside the entry of a team.
    const own = (key: string | null) => Boolean(key?.startsWith(`${userId}/`));
    for (const entry of await tx.contestSubmission.findMany({ where: { team: { members: { some: { userId } } } } })) {
      files.push(...entry.images.filter(own), ...(own(entry.audioKey) ? [entry.audioKey!] : []));
      await tx.contestSubmission.update({
        where: { id: entry.id },
        data: { images: entry.images.filter((key) => !own(key)), ...(own(entry.audioKey) && { audioKey: null, audioMime: null }) },
      });
    }
    const alias = `deleted-${randomBytes(6).toString('hex')}`;
    await tx.user.update({
      where: { id: userId },
      data: {
        login: alias,
        loginKey: alias,
        phone: null,
        telegramId: null,
        passwordHash: '!',
        surname: 'Oʻchirilgan',
        name: '—',
        nameKey: alias,
        publicName: '—',
        nickname: null,
        publicProfile: false,
        bio: '',
        active: false,
        lastSeenAt: null,
      },
    });
    await tx.session.deleteMany(mine);
    await tx.telegramLink.deleteMany(mine);
    await tx.aiMessage.deleteMany(mine);
    await tx.notification.deleteMany(mine);
    await tx.soloProfile.deleteMany(mine);
    await tx.placementAttempt.deleteMany(mine);
    await tx.recording.deleteMany(mine);
    await tx.writing.deleteMany(mine);
    await tx.parentLink.deleteMany({ where: { childId: userId } });
    await tx.postMedia.deleteMany({ where: { post: { userId } } });
    await tx.bugReport.updateMany({ ...mine, data: { description: '', context: {}, fileKey: null } });
    await tx.surveyResponse.updateMany({ ...mine, data: { comment: '' } });
    await tx.extraClass.updateMany({ ...mine, data: { topic: '' } });
    await tx.homeworkSubmission.updateMany({ ...mine, data: { text: '', link: null, fileKey: null, fileName: null, audioKey: null } });
    await tx.post.updateMany({ where: { userId }, data: { state: 'HIDDEN', body: '', title: '' } });
    await tx.comment.updateMany({ where: { userId }, data: { state: 'HIDDEN', body: '' } });
    await audit(tx, { actorId: staff.id, action: 'ERASE', targetType: 'User', targetId: userId });
    return files;
  });
