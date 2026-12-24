import { getTranslations } from 'next-intl/server';
import { PaymentStatus } from '@/components/features/payment-status';
import { NotFoundTile } from '@/components/ui/not-found-tile';
import { db } from '@/lib/db';
import { requireUser } from '@/lib/session';

type Props = PageProps<'/payments/result'>;
export default async function PaymentResult({ searchParams }: Props) {
  const [user, { id }, t] = [await requireUser('STUDENT'), await searchParams, await getTranslations('payments')];
  const payment = typeof id === 'string' ? await db().payment.findFirst({ where: { id, userId: user.id } }) : null;
  if (!payment) return <NotFoundTile />;
  return (
    <div className="mx-auto max-w-md space-y-3">
      <h1 className="page-title">{t('title')}</h1>
      <PaymentStatus id={payment.id} initial={payment.state} amount={payment.amountSom} />
    </div>
  );
}
