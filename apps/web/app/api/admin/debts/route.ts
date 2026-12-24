import { getDebtors, remindDebtors } from '@voyage/db';
import { z } from 'zod';
import { toCsv } from '@/lib/admin/store';
import { api } from '@/lib/api';
import { db } from '@/lib/db';

const ADMINS = ['SUPER_ADMIN', 'BRANCH_ADMIN'] as const;
/** `null` reminds everybody who owes. */
const body = z.object({ userId: z.string().max(40).nullable() });
export const POST = api({ body, roles: ADMINS, perMinute: 30 }, async ({ user, body: { userId } }) => ({ sent: await remindDebtors(db(), user, userId) }));

const COLUMNS = ['login', 'student', 'phone', 'groups', 'monthly', 'due', 'paidAt'];
export const GET = api({ roles: ADMINS }, async ({ user }) => {
  const rows = await getDebtors(db(), user);
  return new Response(
    toCsv(
      COLUMNS,
      rows.map((row) => ({ ...row, student: `${row.surname} ${row.name}`, groups: row.groups.join(' ') })),
    ),
    {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="debts.csv"',
        'Cache-Control': 'private, no-store',
      },
    },
  );
});
