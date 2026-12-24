import { BRAND, formatMoney, formatShortDate, formatTime } from '@voyage/shared';
import { getTranslations } from 'next-intl/server';
import { db } from '@/lib/db';
import { makePdf } from '@/lib/pdf';
import { currentUser } from '@/lib/session';

export const GET = async (_request: Request, { params }: { params: Promise<{ paymentId: string }> }) => {
  const user = await currentUser();
  const payment =
    user &&
    (await db().payment.findFirst({
      where: {
        id: (await params).paymentId,
        ...(user.role === 'BRANCH_ADMIN' ? { user: { branchId: user.branchId ?? '' } } : user.role !== 'SUPER_ADMIN' && { userId: user.id }),
        state: { in: ['PAID', 'REFUNDED'] },
      },
      include: { user: { select: { surname: true, name: true, branch: { select: { name: true } } } } },
    }));
  if (!payment?.paidAt) return new Response(null, { status: 404 });
  const t = await getTranslations({ locale: 'uz', namespace: 'payments' });
  const rows: [string, string][] = [
    [t('receiptNo'), payment.receiptNo!],
    [t('date'), `${formatShortDate(payment.paidAt)} ${formatTime(payment.paidAt)}`],
    [t('student'), `${payment.user.surname} ${payment.user.name}`],
    [t('branch'), payment.user.branch?.name ?? '—'],
    [t('purpose'), t(`type.${payment.type}`)],
    [t('amount'), formatMoney(payment.amountSom)],
    [t('provider'), payment.provider],
    [t('status'), t(`state.${payment.state}`)],
  ];
  const pdf = makePdf([
    { text: BRAND.name, size: 24, bold: true },
    { text: t('receipt'), size: 16, gap: 16 },
    ...rows.map(([name, value], index) => ({ text: `${name}: ${value}`, gap: index ? 12 : 28 })),
    ...(payment.provider === 'mock' ? [{ text: t('mockReceipt'), bold: true, gap: 28 }] : []),
  ]);
  return new Response(new Uint8Array(pdf), {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="receipt-${payment.receiptNo}.pdf"`,
      'Cache-Control': 'private, no-store',
    },
  });
};
