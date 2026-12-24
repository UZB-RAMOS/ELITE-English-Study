'use client';
import { useTranslations } from 'next-intl';
import { BugReport } from '@/components/features/bug-report';
import { ErrorCard, type ErrorProps } from '@/components/ui/error-card';

export default function AppError(props: ErrorProps) {
  const t = useTranslations('bug');
  return (
    <ErrorCard {...props}>
      <BugReport
        trigger={
          <button type="button" className="btn btn-secondary">
            {t('title')}
          </button>
        }
      />
    </ErrorCard>
  );
}
