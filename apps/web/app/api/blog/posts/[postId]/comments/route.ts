import { addComment } from '@voyage/db';
import { economyConfig } from '@voyage/shared';
import { z } from 'zod';
import { api } from '@/lib/api';
import { db } from '@/lib/db';
import { assertFeature } from '@/lib/features';
import { loadComments } from '@/lib/feed';

export const GET = api({}, ({ user, params }) => loadComments(user.id, params.postId!));
const body = z.object({ body: z.string().trim().min(1).max(economyConfig.blog.commentMax), parentId: z.string().max(40).nullable() });
/** Comments of the KIDS track wait for a teacher, so the answer also says whether this one is visible. */
export const POST = api({ body, roles: ['STUDENT', 'TEACHER', 'BRANCH_ADMIN', 'SUPER_ADMIN'], perMinute: 12 }, async ({ user, params, body: input }) => {
  await assertFeature('blog');
  const { state } = await addComment(db(), user.id, { ...input, postId: params.postId! }, economyConfig);
  return { held: state === 'PENDING', items: await loadComments(user.id, params.postId!) };
});
