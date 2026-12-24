import { z } from 'zod';
import { api, ApiError } from '@/lib/api';
import { db } from '@/lib/db';
import { ownsFile } from '@/lib/storage';

const line = z.string().max(300);
const body = z.object({
  category: z.enum(['CONTENT', 'DESIGN', 'FUNCTION', 'OTHER']),
  description: z.string().trim().min(5).max(2000),
  fileKey: z.string().max(120).optional(),
  context: z.object({ route: line, version: line, locale: line, userAgent: line, screen: line, errors: z.array(line).max(5) }),
});
export const POST = api({ body, perMinute: 5 }, async ({ user, body: report }) => {
  if (report.fileKey && !ownsFile(user.id, report.fileKey)) throw new ApiError('NOT_FOUND');
  await db().bugReport.create({ data: { ...report, userId: user.id } });
  return null;
});
