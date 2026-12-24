'use client';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Component, startTransition, type ReactNode } from 'react';

function Failure({ reset }: { reset: () => void }) {
  const t = useTranslations('common');
  const router = useRouter();
  const retry = () =>
    startTransition(() => {
      router.refresh();
      reset();
    });
  return (
    <div className="card space-y-3" role="alert">
      <p>{t('error')}</p>
      <button type="button" className="btn btn-secondary" onClick={retry}>
        {t('retry')}
      </button>
    </div>
  );
}

/** One failed card never breaks the page. */
export class CardBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override render() {
    return this.state.failed ? <Failure reset={() => this.setState({ failed: false })} /> : this.props.children;
  }
}

export function CardSkeleton({ tall = false }: { tall?: boolean }) {
  const t = useTranslations('common');
  return (
    <div className={`card animate-pulse space-y-3 ${tall ? 'min-h-96' : 'min-h-32'}`} role="status" aria-label={t('loading')}>
      <div className="bg-surface-2 rounded-control h-5 w-1/3" />
      <div className="bg-surface-2 rounded-control h-4 w-2/3" />
      <div className="bg-surface-2 rounded-control h-4 w-1/2" />
    </div>
  );
}
