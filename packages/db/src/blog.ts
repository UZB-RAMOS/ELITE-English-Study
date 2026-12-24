import { dayStart, moderateText, isAllowedLink, type EconomyConfig } from '@voyage/shared';
import { groupScope, isKid, type Staff } from './access';
import { audit } from './audit';
import type { Db, Tx } from './client';
import { DomainError } from './errors';
import type { Prisma } from './generated/prisma/client';
import { lockUser } from './ledger';
import { notify } from './notifications';

export const BLOCKED_WORDS_KEY = 'blocked-words';
/** Phone numbers, accounts, unknown links and rude words never reach the feed. */
export const assertClean = async (tx: Tx, text: string) => {
  const extra = await tx.contentBlock.findUnique({ where: { key: BLOCKED_WORDS_KEY }, select: { body: true } });
  if (moderateText(text, extra?.body.split(/[\s,]+/) ?? []).length) throw new DomainError('TEXT_REJECTED');
};

export interface NewPost {
  title: string;
  body: string;
  /** An answer to the theme of the week. */
  themed: boolean;
  link: string | null;
  files: { key: string; mime: string }[];
}
export const postsLeft = async (db: Db | Tx, userId: string, config: EconomyConfig, now = new Date()): Promise<number> =>
  Math.max(0, config.blog.postsPerDay - (await db.post.count({ where: { userId, createdAt: { gte: dayStart(now) } } })));

/** Posts of the KIDS track always wait for a teacher, others only the first few of every student. */
export const createPost = (db: Db, userId: string, input: NewPost, config: EconomyConfig, now = new Date()) =>
  db.$transaction(async (tx) => {
    await lockUser(tx, userId);
    if ((await postsLeft(tx, userId, config, now)) === 0) throw new DomainError('DAILY_LIMIT');
    const images = input.files.filter((file) => file.mime.startsWith('image/')).length;
    if (images > config.blog.imagesPerPost || input.files.length - images > (images ? 0 : 1)) throw new DomainError('INVALID_STATE');
    await assertClean(tx, `${input.title}\n${input.body}`);
    if (input.link && !isAllowedLink(input.link)) throw new DomainError('TEXT_REJECTED');
    const { role } = await tx.user.findUniqueOrThrow({ where: { id: userId }, select: { role: true } });
    const approved = await tx.post.count({ where: { userId, state: 'VISIBLE' } });
    const state = role !== 'STUDENT' || (approved >= config.blog.heldPosts && !(await isKid(tx, userId))) ? ('VISIBLE' as const) : ('PENDING' as const);
    const { files, ...data } = input;
    const post = await tx.post.create({
      data: { ...data, userId, state, createdAt: now, media: { create: files.map((file, order) => ({ order, fileKey: file.key, mime: file.mime })) } },
    });
    return { id: post.id, state };
  });

/** Own posts are visible to their author in every state. */
const readable = (userId: string): Prisma.PostWhereInput => ({ OR: [{ state: 'VISIBLE' }, { userId }] });
export const setLike = (db: Db, userId: string, postId: string, on: boolean) =>
  db.$transaction(async (tx) => {
    const post = await tx.post.findFirst({ where: { id: postId, state: 'VISIBLE' }, select: { id: true } });
    if (!post) throw new DomainError('NOT_FOUND');
    const changed = on
      ? (await tx.like.createMany({ data: [{ postId, userId }], skipDuplicates: true })).count
      : (await tx.like.deleteMany({ where: { postId, userId } })).count;
    const { likeCount } = await tx.post.update({
      where: { id: postId },
      data: { likeCount: { increment: on ? changed : -changed } },
      select: { likeCount: true },
    });
    return { likeCount };
  });

export const addComment = (db: Db, userId: string, input: { postId: string; parentId: string | null; body: string }, config: EconomyConfig) =>
  db.$transaction(async (tx) => {
    if (!input.body || input.body.length > config.blog.commentMax) throw new DomainError('INVALID_STATE');
    if (!(await tx.post.count({ where: { id: input.postId, state: 'VISIBLE' } }))) throw new DomainError('NOT_FOUND');
    // Only one level of replies: a reply always points at a top comment of the same post.
    if (input.parentId && !(await tx.comment.count({ where: { id: input.parentId, postId: input.postId, parentId: null, state: 'VISIBLE' } })))
      throw new DomainError('NOT_FOUND');
    await assertClean(tx, input.body);
    const { role } = await tx.user.findUniqueOrThrow({ where: { id: userId }, select: { role: true } });
    const state = role === 'STUDENT' && (await isKid(tx, userId)) ? ('PENDING' as const) : ('VISIBLE' as const);
    return tx.comment.create({ data: { ...input, userId, state }, select: { id: true, state: true } });
  });

const PAGE = 10;
export type FeedTab = 'all' | 'top' | 'theme' | 'branch' | 'mine';
const author = { select: { id: true, publicName: true, role: true } } as const;
export const getFeed = async (db: Db, reader: { id: string; branchId: string | null }, tab: FeedTab, cursor?: string, now = new Date()) => {
  const rows = await db.post.findMany({
    where: {
      AND: [readable(reader.id)],
      ...(tab === 'top' && { createdAt: { gte: new Date(now.getTime() - 7 * 86_400_000) } }),
      ...(tab === 'theme' && { themed: true }),
      ...(tab === 'mine' && { userId: reader.id }),
      ...(tab === 'branch' && { user: { branchId: reader.branchId ?? '-' } }),
    },
    orderBy: [...(tab === 'top' ? [{ likeCount: 'desc' as const }] : []), { createdAt: 'desc' }, { id: 'desc' }],
    take: PAGE + 1,
    ...(cursor && { cursor: { id: cursor }, skip: 1 }),
    include: {
      user: author,
      media: { orderBy: { order: 'asc' } },
      likes: { where: { userId: reader.id }, select: { id: true } },
      _count: { select: { comments: { where: { state: 'VISIBLE' } } } },
    },
  });
  const items = rows.slice(0, PAGE).map(({ likes, _count, media, updatedAt: _updated, ...post }) => ({
    ...post,
    liked: likes.length > 0,
    commentCount: _count.comments,
    media: media.map(({ fileKey, mime }) => ({ fileKey, mime })),
  }));
  return { items, next: rows.length > PAGE ? items.at(-1)!.id : null };
};
export type FeedPost = Awaited<ReturnType<typeof getFeed>>['items'][number];

export const getComments = async (db: Db, postId: string, take = 100) =>
  db.comment.findMany({
    where: { postId, state: 'VISIBLE', OR: [{ parentId: null }, { parent: { state: 'VISIBLE' } }] },
    orderBy: { createdAt: 'asc' },
    take,
    select: { id: true, parentId: true, body: true, createdAt: true, user: author },
  });

export type ReportTarget = 'POST' | 'COMMENT';
/** Enough reports hide the item until a teacher decides. One person reports an item once. */
export const reportItem = (db: Db, userId: string, input: { targetType: ReportTarget; targetId: string; reason: string }, config: EconomyConfig) =>
  db.$transaction(async (tx) => {
    const where = { id: input.targetId, state: 'VISIBLE' as const };
    const item =
      input.targetType === 'POST'
        ? await tx.post.findFirst({ where, select: { userId: true } })
        : await tx.comment.findFirst({ where, select: { userId: true } });
    if (!item) throw new DomainError('NOT_FOUND');
    if (item.userId === userId) throw new DomainError('NOT_ALLOWED');
    if (!(await tx.report.createMany({ data: [{ ...input, userId }], skipDuplicates: true })).count) throw new DomainError('ALREADY_DONE');
    if ((await tx.report.count({ where: { targetType: input.targetType, targetId: input.targetId, state: 'OPEN' } })) < config.blog.reportsToHide) return;
    if (input.targetType === 'POST') await tx.post.update({ where: { id: input.targetId }, data: { state: 'PENDING' } });
    else await tx.comment.update({ where: { id: input.targetId }, data: { state: 'PENDING' } });
  });

/** Teachers decide about their own students, branch admins about their branch. */
export const moderationScope = (staff: Staff) => {
  if (staff.role === 'SUPER_ADMIN') return {};
  if (staff.role === 'BRANCH_ADMIN') return { branchId: staff.branchId ?? '-' };
  return { enrollments: { some: { active: true, group: groupScope(staff) } } };
};
/** Staff decision about a waiting or reported item. The author always learns the outcome. */
export const moderateItem = (db: Db, staff: Staff, targetType: ReportTarget, targetId: string, state: 'VISIBLE' | 'HIDDEN') =>
  db.$transaction(async (tx) => {
    const where = { id: targetId, state: 'PENDING' as const, user: moderationScope(staff) };
    const changed = targetType === 'POST' ? await tx.post.updateMany({ where, data: { state } }) : await tx.comment.updateMany({ where, data: { state } });
    if (!changed.count) throw new DomainError('INVALID_STATE');
    const item =
      targetType === 'POST'
        ? await tx.post.findUniqueOrThrow({ where: { id: targetId }, select: { userId: true, body: true } })
        : await tx.comment.findUniqueOrThrow({ where: { id: targetId }, select: { userId: true, body: true } });
    await tx.report.updateMany({
      where: { targetType, targetId, state: 'OPEN' },
      data: { state: state === 'HIDDEN' ? 'UPHELD' : 'DISMISSED', handledById: staff.id },
    });
    await audit(tx, { actorId: staff.id, action: state, targetType, targetId });
    await notify(tx, { userId: item.userId, type: 'MODERATION', params: { title: item.body.slice(0, 60), state }, href: '/blog?tab=all' });
  });

/** Returns the file keys, so the caller can remove the stored files too. */
export const deletePost = (db: Db, userId: string, postId: string): Promise<string[]> =>
  db.$transaction(async (tx) => {
    const post = await tx.post.findFirst({
      where: { id: postId, userId },
      select: { media: { select: { fileKey: true } }, comments: { select: { id: true } } },
    });
    if (!post) throw new DomainError('NOT_FOUND');
    await tx.report.deleteMany({
      where: {
        OR: [
          { targetType: 'POST', targetId: postId },
          { targetType: 'COMMENT', targetId: { in: post.comments.map((row) => row.id) } },
        ],
      },
    });
    for (const table of [tx.like, tx.comment, tx.postMedia] as { deleteMany: (args: object) => Promise<unknown> }[])
      await table.deleteMany({ where: { postId } });
    await tx.post.delete({ where: { id: postId } });
    return post.media.map((file) => file.fileKey);
  });
