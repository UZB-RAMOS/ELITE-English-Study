'use client';
import type { ImportReport } from '@voyage/db';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import type { POST } from '@/app/api/admin/content/route';
import { FormError } from '@/components/ui/form-error';
import { callRoute } from '@/lib/client-api';
import { useRequest } from '@/lib/use-request';

/** First a trial run that writes nothing, then the same file for real. */
export function ContentImport() {
  const t = useTranslations('admin');
  const router = useRouter();
  const [file, setFile] = useState<unknown>(null);
  const [saved, setSaved] = useState(false);
  const { pending, result, run, clear } = useRequest<ImportReport>();
  const send = async (content: unknown, dryRun: boolean) => {
    const answer = await run(() => callRoute<typeof POST>('/api/admin/content', { file: content, dryRun }));
    setSaved(answer.ok && !dryRun);
    if (answer.ok && !dryRun) router.refresh();
  };
  const choose = async (chosen: File | undefined) => {
    clear();
    setFile(null);
    setSaved(false);
    if (!chosen) return;
    let content: unknown = null;
    try {
      content = JSON.parse(await chosen.text());
    } catch {
      // The server answers that the file is wrong.
    }
    setFile(content);
    await send(content, true);
  };
  return (
    <div className="space-y-3">
      <label className="grid gap-1 font-medium">
        <span>{t('importFile')}</span>
        <input
          type="file"
          accept="application/json,.json"
          disabled={pending}
          onChange={(event) => void choose(event.target.files?.[0])}
          className="field py-2"
        />
      </label>
      <FormError result={result} />
      <div role="status" className="space-y-1">
        {result?.ok && (
          <>
            <p className={saved ? 'text-success font-semibold' : 'font-semibold'}>{t(saved ? 'contentSaved' : 'contentChecked')}</p>
            <p>{t('contentCount', { ...result.data })}</p>
          </>
        )}
      </div>
      {result?.ok && !saved && (
        <button type="button" className="btn btn-primary" disabled={pending} onClick={() => void send(file, false)}>
          {t('contentApply')}
        </button>
      )}
    </div>
  );
}
