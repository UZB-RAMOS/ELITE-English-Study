'use client';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Dialog } from '@/components/ui/dialog';
import { FormError } from '@/components/ui/form-error';
import { callApi, type ApiResult } from '@/lib/client-api';

export function ImportButton({ resource }: { resource: string }) {
  const t = useTranslations('admin');
  const router = useRouter();
  const [result, setResult] = useState<ApiResult<{ count: number }> | null>(null);
  const load = async (file: File | undefined) => {
    if (!file) return;
    let rows: unknown;
    try {
      rows = JSON.parse(await file.text());
    } catch {
      rows = null;
    }
    const response = await callApi<{ count: number }>(`/api/admin/resources/${resource}`, { rows });
    setResult(response);
    if (response.ok) router.refresh();
  };
  return (
    <Dialog
      title={t('import')}
      description={t('importHint')}
      onOpenChange={() => setResult(null)}
      trigger={
        <button type="button" className="btn btn-secondary">
          {t('import')}
        </button>
      }
    >
      <div className="space-y-3">
        <label htmlFor="import-file" className="font-medium">
          {t('importFile')}
        </label>
        <input id="import-file" type="file" accept="application/json,.json" onChange={(event) => load(event.target.files?.[0])} className="field py-2" />
        <FormError result={result} />
        <p role="status" className="text-success empty:hidden">
          {result?.ok && t('imported', { count: result.data.count })}
        </p>
      </div>
    </Dialog>
  );
}
