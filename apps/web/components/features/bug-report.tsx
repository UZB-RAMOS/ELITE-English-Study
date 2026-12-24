'use client';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import type { POST } from '@/app/api/bug-reports/route';
import { Dialog, type DialogProps } from '@/components/ui/dialog';
import { FormError } from '@/components/ui/form-error';
import { recentErrors } from '@/lib/browser-state';
import { callRoute } from '@/lib/client-api';
import { uploadFile } from '@/lib/upload';
import { useRequest } from '@/lib/use-request';

const CATEGORIES = ['FUNCTION', 'DESIGN', 'CONTENT', 'OTHER'] as const;
type Category = (typeof CATEGORIES)[number];
const MAX = 2000;

export function BugReport({ trigger }: Pick<DialogProps, 'trigger'>) {
  const t = useTranslations('bug');
  const [category, setCategory] = useState<Category>('FUNCTION');
  const [description, setDescription] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const { pending, result, run, clear } = useRequest<null>();

  const send = () =>
    run(async () => {
      const uploaded = file && (await uploadFile(file, 'image'));
      if (uploaded && !uploaded.ok) return uploaded;
      const context = {
        route: location.pathname,
        version: process.env.NEXT_PUBLIC_APP_VERSION ?? '',
        locale: document.documentElement.lang,
        userAgent: navigator.userAgent.slice(0, 300),
        screen: `${innerWidth}x${innerHeight}`,
        errors: [...recentErrors],
      };
      return callRoute<typeof POST>('/api/bug-reports', { category, description, fileKey: uploaded?.data.key, context });
    });
  const reset = (open: boolean) => {
    if (!open) return;
    clear();
    setDescription('');
    setFile(null);
  };
  return (
    <Dialog title={t('title')} description={t('text')} trigger={trigger} onOpenChange={reset}>
      {result?.ok ? (
        <p role="status" className="text-success font-semibold">
          {t('sent')}
        </p>
      ) : (
        <div className="space-y-4">
          <div className="space-y-1">
            <label htmlFor="bug-category" className="font-medium">
              {t('category')}
            </label>
            <select id="bug-category" value={category} onChange={(event) => setCategory(event.target.value as Category)} className="field">
              {CATEGORIES.map((item) => (
                <option key={item} value={item}>
                  {t(`categories.${item}`)}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <label htmlFor="bug-text" className="font-medium">
              {t('description')}
            </label>
            <textarea
              id="bug-text"
              rows={4}
              maxLength={MAX}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              className="field py-2"
            />
            <p className="text-muted text-right text-sm tabular-nums">
              {description.length}/{MAX}
            </p>
          </div>
          <div className="space-y-1">
            <label htmlFor="bug-file" className="font-medium">
              {t('file')}
            </label>
            <input
              id="bug-file"
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(event) => setFile(event.target.files?.[0] ?? null)}
              className="field py-2"
            />
          </div>
          <FormError result={result} />
          <button type="button" className="btn btn-primary w-full" disabled={pending || description.trim().length < 5} onClick={send}>
            {t('send')}
          </button>
        </div>
      )}
    </Dialog>
  );
}
