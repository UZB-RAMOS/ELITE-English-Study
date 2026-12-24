import { getComments, getFeed, getLoadouts, type FeedTab } from '@voyage/db';
import type { Loadout } from '@voyage/shared';
import { db } from './db';
import type { SessionUser } from './session';
import { fileUrl } from './storage';

export const FEED_TABS = ['all', 'top', 'theme', 'branch', 'mine'] as const satisfies readonly FeedTab[];
export interface FeedItem {
  id: string;
  mine: boolean;
  author: string;
  /** Null for staff: only students have a public profile. */
  profile: string | null;
  staff: boolean;
  loadout: Loadout;
  at: string;
  hours: number;
  themed: boolean;
  title: string;
  body: string;
  link: string | null;
  state: 'VISIBLE' | 'PENDING' | 'HIDDEN';
  likeCount: number;
  liked: boolean;
  commentCount: number;
  images: string[];
}
export interface FeedPage {
  items: FeedItem[];
  next: string | null;
}

/** The server computes the age of a post, so the first paint and hydration always agree. */
export const loadFeed = async (user: SessionUser, tab: FeedTab, cursor?: string): Promise<FeedPage> => {
  const { items, next } = await getFeed(db(), user, tab, cursor);
  const loadouts = await getLoadouts(db(), [...new Set(items.map((post) => post.userId))]);
  return {
    next,
    items: items.map(({ id, themed, title, body, link, state, likeCount, liked, commentCount, user: author, createdAt, userId, media }) => ({
      ...{ id, themed, title, body, link, state, likeCount, liked, commentCount },
      mine: userId === user.id,
      profile: author.role === 'STUDENT' ? userId : null,
      author: author.publicName,
      staff: author.role !== 'STUDENT',
      loadout: loadouts.get(userId)!,
      at: createdAt.toISOString(),
      hours: Math.floor((Date.now() - createdAt.getTime()) / 3_600_000),
      images: media.filter((file) => file.mime.startsWith('image/')).map((file) => fileUrl(file.fileKey)),
    })),
  };
};

export interface CommentItem {
  id: string;
  parentId: string | null;
  body: string;
  at: string;
  author: string;
  mine: boolean;
  loadout: Loadout;
}
export const loadComments = async (userId: string, postId: string): Promise<CommentItem[]> => {
  const rows = await getComments(db(), postId);
  const loadouts = await getLoadouts(db(), [...new Set(rows.map((row) => row.user.id))]);
  return rows.map((row) => ({
    id: row.id,
    parentId: row.parentId,
    body: row.body,
    at: row.createdAt.toISOString(),
    author: row.user.publicName,
    mine: row.user.id === userId,
    loadout: loadouts.get(row.user.id)!,
  }));
};
