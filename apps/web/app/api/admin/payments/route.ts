import { MAX_PAYMENT, MIN_PAYMENT, recordManualPayment } from '@voyage/db';
import { economyConfig, searchKey } from '@voyage/shared';
import { z } from 'zod';
import { toCsv } from '@/lib/admin/store';
import { api, ApiError } from '@/lib/api';
import { db } from '@/lib/db';

const ADMINS = ['SUPER_ADMIN', 'BRANCH_ADMIN'] as const;
const body = z.object({
  login: z.string().trim().min(1).max(60),
  amountSom: z.number().int().min(MIN_PAYMENT).max(MAX_PAYMENT),
  note: z.string().trim().min(3).max(200),
  requestKey: z.uuid(),
});
export const POST = api({ body, roles: ADMINS }, async ({ user, body: { login, ...input } }) => {
  const student = await db().user.findFirst({ where: { loginKey: searchKey(login), role: 'STUDENT' }, select: { id: true } });
  if (!student) throw new ApiError('NOT_FOUND');
  await recordManualPayment(db(), user, { ...input, userId: student.id }, economyConfig);
  return null;
});
const COLUMNS = ['receiptNo', 'login', 'student', 'type', 'provider', 'providerRef', 'amountSom', 'state', 'createdAt', 'paidAt'];
export const GET = api({ roles: ADMINS }, async ({ user }) => {
  const rows = await db().payment.findMany({
    where: user.role === 'SUPER_ADMIN' ? {} : { user: { branchId: user.branchId ?? '-' } },
    orderBy: { createdAt: 'desc' },
    take: 20_000,
    include: { user: { select: { login: true, surname: true, name: true } } },
  });
  return new Response(
    toCsv(
      COLUMNS,
      rows.map((row) => ({ ...row, login: row.user.login, student: `${row.user.surname} ${row.user.name}` })),
    ),
    {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="payments.csv"',
        'Cache-Control': 'private, no-store',
      },
    },
  );
});
