import { createPost } from '@voyage/db';
import { economyConfig } from '@voyage/shared';
import { z } from 'zod';
import { api, ApiError } from '@/lib/api';
import { db } from '@/lib/db';
import { assertFeature } from '@/lib/features';
import { FEED_TABS, loadFeed } from '@/lib/feed';
import { fileExtension, MIME, ownsFile } from '@/lib/storage';

const AUTHORS = ['STUDENT', 'TEACHER', 'BRANCH_ADMIN', 'SUPER_ADMIN'] as const;
export const GET = api({ roles: AUTHORS }, async ({ user, request }) => {
  const query = new URL(request.url).searchParams;
  const tab = FEED_TABS.find((item) => item === query.get('tab')) ?? 'all';
  return loadFeed(user, tab, query.get('cursor')?.slice(0, 40) || undefined);
});

const body = z.object({
  title: z.string().trim().max(120),
  body: z.string().trim().min(1).max(2000),
  themed: z.boolean(),
  link: z.string().trim().max(300).nullable(),
  files: z.array(z.string().max(120)).max(economyConfig.blog.imagesPerPost),
});
export const POST = api({ body, roles: AUTHORS, perMinute: 6 }, async ({ user, body: { files, ...post } }) => {
  await assertFeature('blog');
  const media = files.map((key) => ({ key, mime: MIME[fileExtension(key)] ?? '' }));
  if (media.some(({ key, mime }) => !ownsFile(user.id, key) || !mime.startsWith('image/'))) throw new ApiError('FILE_REJECTED');
  return createPost(db(), user.id, { ...post, link: post.link || null, files: media }, economyConfig);
});
