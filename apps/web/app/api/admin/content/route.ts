import { exportContent, importContent } from '@voyage/db';
import { z } from 'zod';
import { api } from '@/lib/api';
import { db } from '@/lib/db';

export const GET = api({ roles: ['SUPER_ADMIN'] }, async () => {
  const content = await exportContent(db());
  return new Response(JSON.stringify(content, null, 2), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': 'attachment; filename="content.json"',
      'Cache-Control': 'private, no-store',
    },
  });
});
export const POST = api({ body: z.object({ file: z.unknown(), dryRun: z.boolean() }), roles: ['SUPER_ADMIN'], perMinute: 10 }, ({ user, body }) =>
  importContent(db(), user, body.file, body.dryRun),
);
