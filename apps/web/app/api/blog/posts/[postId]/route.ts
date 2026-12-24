import { deletePost } from '@voyage/db';
import { api } from '@/lib/api';
import { db } from '@/lib/db';
import { storage } from '@/lib/storage';

export const DELETE = api({}, async ({ user, params }) => {
  const files = await deletePost(db(), user.id, params.postId!);
  for (const key of files) await storage().remove(key);
  return null;
});
