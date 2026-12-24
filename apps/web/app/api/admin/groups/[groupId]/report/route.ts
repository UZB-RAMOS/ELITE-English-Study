import { getClassReport } from '@voyage/db';
import { toCsv } from '@/lib/admin/store';
import { api } from '@/lib/api';
import { db } from '@/lib/db';
import { STAFF } from '@/lib/session';

const COLUMNS = ['surname', 'name', 'cefr', 'level', 'lessons', 'average', 'words', 'dueWords', 'missed', 'waiting', 'attendance', 'streak'];
export const GET = api({ roles: STAFF }, async ({ user, params }) => {
  const { group, lines } = await getClassReport(db(), user, params.groupId!);
  return new Response(
    toCsv(
      COLUMNS,
      lines.map((line) => ({ ...line })),
    ),
    {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="${group.code.replace(/[^\w-]/g, '_')}.csv"`,
        'Cache-Control': 'private, no-store',
      },
    },
  );
});
