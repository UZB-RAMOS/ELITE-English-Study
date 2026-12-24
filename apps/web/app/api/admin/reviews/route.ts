import { reviewHomework, reviewRecording, reviewWriting } from '@voyage/db';
import { economyConfig } from '@voyage/shared';
import { z } from 'zod';
import { api, ApiError } from '@/lib/api';
import { db } from '@/lib/db';
import { STAFF } from '@/lib/session';
import { ownsFile } from '@/lib/storage';

const mark = z.number().int().min(1).max(5).optional();
const body = z
  .object({
    kind: z.enum(['homework', 'speaking', 'writing']),
    id: z.string().max(40),
    state: z.enum(['GRADED', 'RETURNED']),
    grade: z.number().int().min(0).max(100).nullable(),
    comment: z.string().trim().max(1000),
    rubric: z.object({ grammar: mark, vocabulary: mark, fluency: mark, task: mark }),
    remarks: z.array(z.object({ from: z.number().int().min(0), to: z.number().int().min(1), note: z.string().trim().min(1).max(200) })).max(30),
    replyKey: z.string().max(120).nullable(),
  })
  .refine((value) => (value.state === 'RETURNED' ? value.comment !== '' && value.kind !== 'speaking' : value.grade !== null), { path: ['grade'] });
/** The grade of a teacher always wins over an automatic one. Each service checks that the student belongs to this teacher. */
export const POST = api({ body, roles: STAFF }, async ({ user, body: { kind, id, state, grade, comment, rubric, remarks, replyKey } }) => {
  if (replyKey && !ownsFile(user.id, replyKey)) throw new ApiError('NOT_FOUND');
  if (kind === 'homework') await reviewHomework(db(), user, id, { state, grade, comment, rubric, audioKey: replyKey }, economyConfig);
  else if (kind === 'writing') await reviewWriting(db(), user, id, { state, grade, comment, rubric, remarks, replyKey });
  else await reviewRecording(db(), user, id, { score: grade!, comment, rubric, replyKey });
  return null;
});
