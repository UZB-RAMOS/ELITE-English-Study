'use client';
import { useTranslations } from 'next-intl';
import { useState, type ComponentProps } from 'react';
import { FormError } from '@/components/ui/form-error';
import { uploadFile, type Uploaded } from '@/lib/upload';
import { useRequest } from '@/lib/use-request';

/** The key of a recording: a file of the project or one uploaded here. */
export function AudioField({ defaultValue, ...common }: ComponentProps<'input'> & { defaultValue: string }) {
  const t = useTranslations('admin');
  const [key, setKey] = useState(defaultValue);
  const [url, setUrl] = useState<string | null>(null);
  const { pending, result, run } = useRequest<Uploaded>();
  const choose = async (file: File | undefined) => {
    if (!file) return;
    const answer = await run(() => uploadFile(file, 'audio'));
    if (!answer.ok) return;
    setKey(answer.data.key);
    setUrl(answer.data.url);
  };
  const source = url ?? (key.startsWith('/') ? key : null);
  return (
    <div className="space-y-2">
      <input
        {...common}
        type="text"
        maxLength={300}
        value={key}
        onChange={(event) => {
          setKey(event.target.value);
          setUrl(null);
        }}
      />
      <input
        type="file"
        accept="audio/*"
        disabled={pending}
        aria-label={t('audioUpload')}
        onChange={(event) => void choose(event.target.files?.[0])}
        className="field py-2"
      />
      {source && <audio controls preload="none" src={source} className="w-full" />}
      <FormError result={result} />
    </div>
  );
}
