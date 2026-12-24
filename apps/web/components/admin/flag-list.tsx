'use client';
import type { Flag, Flags } from '@voyage/shared';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import type { PUT } from '@/app/api/admin/flags/route';
import { FormError } from '@/components/ui/form-error';
import { Toggle } from '@/components/ui/toggle';
import { callRoute } from '@/lib/client-api';
import { useRequest } from '@/lib/use-request';

export function FlagList({ saved }: { saved: Flags }) {
  const t = useTranslations('admin.flag');
  const router = useRouter();
  const [flags, setFlags] = useState(saved);
  const { pending, result, run } = useRequest<null>();
  const change = async (key: Flag, enabled: boolean) => {
    if (!(await run(() => callRoute<typeof PUT>('/api/admin/flags', { key, enabled }, 'PUT'))).ok) return;
    setFlags({ ...flags, [key]: enabled });
    router.refresh();
  };
  return (
    <div className="card divide-border max-w-2xl divide-y">
      {(Object.keys(saved) as Flag[]).map((key) => (
        <div key={key} className="py-1">
          <Toggle label={t(key)} checked={flags[key]} disabled={pending} onChange={(enabled) => void change(key, enabled)} />
        </div>
      ))}
      <FormError result={result} />
    </div>
  );
}
