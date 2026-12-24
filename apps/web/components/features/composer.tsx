'use client';
import { ImagePlus, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState, type ChangeEvent, type FormEvent } from 'react';
import type { POST } from '@/app/api/blog/posts/route';
import { FormError } from '@/components/ui/form-error';
import { callRoute } from '@/lib/client-api';
import { uploadFile } from '@/lib/upload';
import { useRequest } from '@/lib/use-request';

const LIMIT = 8 * 1024 * 1024;
const TEXT = 2000;
export function Composer({ left, images, hosts, theme }: { left: number; images: number; hosts: string; theme: boolean }) {
  const t = useTranslations('blog');
  const router = useRouter();
  const [text, setText] = useState('');
  const [title, setTitle] = useState('');
  const [link, setLink] = useState('');
  const [themed, setThemed] = useState(false);
  const [files, setFiles] = useState<File[]>([]);
  const [fileNote, setFileNote] = useState(false);
  const { pending, result, run } = useRequest<{ state: string }>();

  const add = (event: ChangeEvent<HTMLInputElement>) => {
    const next = [...files, ...(event.target.files ?? [])];
    event.target.value = '';
    const fits = next.length <= images && next.every((file) => file.size <= LIMIT);
    setFileNote(!fits);
    if (fits) setFiles(next);
  };
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const answer = await run(async () => {
      const keys: string[] = [];
      for (const file of files) {
        const uploaded = await uploadFile(file, 'image');
        if (!uploaded.ok) return uploaded;
        keys.push(uploaded.data.key);
      }
      return callRoute<typeof POST>('/api/blog/posts', { title, body: text, themed, link: link || null, files: keys });
    });
    if (!answer.ok) return;
    setText('');
    setTitle('');
    setLink('');
    setFiles([]);
    setThemed(false);
    router.refresh();
  };
  return (
    <form onSubmit={submit} className="card space-y-3">
      <label className="grid gap-1">
        <span className="sr-only">{t('placeholder')}</span>
        <textarea
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder={t('placeholder')}
          maxLength={TEXT}
          rows={3}
          required
          disabled={left === 0}
          className="field py-2"
        />
      </label>
      {text && (
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="grid gap-1 text-sm font-medium">
            <span>{t('titleField')}</span>
            <input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={120} className="field" />
          </label>
          <label className="grid gap-1 text-sm font-medium">
            <span>{t('link')}</span>
            <input
              type="url"
              value={link}
              onChange={(event) => setLink(event.target.value)}
              maxLength={300}
              placeholder="https://"
              aria-describedby="link-hosts"
              className="field"
            />
          </label>
          <p id="link-hosts" className="text-muted text-sm sm:col-span-2">
            {t('linkHosts', { hosts })}
          </p>
        </div>
      )}
      {files.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {files.map((file, index) => (
            <li key={`${file.name}${index}`} className="bg-surface-2 rounded-control flex max-w-full items-center gap-1 pl-3 text-sm">
              <span className="truncate">{file.name}</span>
              {index === 0 && files.length > 1 && <span className="text-muted shrink-0">({t('cover')})</span>}
              <button
                type="button"
                onClick={() => setFiles(files.filter((_, at) => at !== index))}
                aria-label={t('removeFile', { name: file.name })}
                className="grid size-11 shrink-0 place-items-center"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <p role="status" className="text-warning text-sm empty:hidden">
        {fileNote && t('fileLimit', { count: images })}
      </p>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <label className="btn btn-secondary cursor-pointer px-4! focus-within:outline-3">
          <ImagePlus className="size-5" aria-hidden="true" />
          {t('attach')}
          <input type="file" multiple accept="image/jpeg,image/png,image/webp" onChange={add} className="sr-only" />
        </label>
        {theme && (
          <label className="flex min-h-11 items-center gap-2 font-medium">
            <input type="checkbox" checked={themed} onChange={(event) => setThemed(event.target.checked)} className="accent-primary size-5" />
            {t('themed')}
          </label>
        )}
        <button type="submit" className="btn btn-primary ml-auto max-sm:w-full" disabled={pending || left === 0 || !text.trim()}>
          {pending ? t('sending') : t('publish')}
        </button>
      </div>
      <p className="text-muted text-sm">{left > 0 ? t('left', { count: left }) : t('noneLeft')}</p>
      <FormError result={result} />
      <p role="status" className="text-success text-sm empty:hidden">
        {result?.ok && (result.data.state === 'PENDING' ? t('held') : t('published'))}
      </p>
    </form>
  );
}
