'use client';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import type { PATCH } from '@/app/api/me/profile/route';
import { Dialog } from '@/components/ui/dialog';
import { FormError } from '@/components/ui/form-error';
import { callRoute } from '@/lib/client-api';
import { useRequest } from '@/lib/use-request';

const MAX = 160;
export function BioForm({ bio }: { bio: string }) {
  const t = useTranslations('profile');
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState(bio);
  const { pending, result, run } = useRequest<null>();
  const save = async () => {
    if (!(await run(() => callRoute<typeof PATCH>('/api/me/profile', { bio: text }, 'PATCH'))).ok) return;
    setOpen(false);
    router.refresh();
  };
  return (
    <Dialog
      title={t('bio')}
      description={t('bioHint')}
      open={open}
      onOpenChange={setOpen}
      trigger={
        <button type="button" className="btn btn-secondary">
          {t('edit')}
        </button>
      }
    >
      <div className="space-y-3">
        <textarea aria-label={t('bio')} rows={4} maxLength={MAX} value={text} onChange={(event) => setText(event.target.value)} className="field py-2" />
        <p className="text-muted text-right text-sm tabular-nums">
          {text.length}/{MAX}
        </p>
        <FormError result={result} />
        <button type="button" className="btn btn-primary w-full" disabled={pending} onClick={() => void save()}>
          {t('save')}
        </button>
      </div>
    </Dialog>
  );
}
