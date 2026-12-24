'use client';
import { economyConfig } from '@voyage/shared';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState, type FormEvent } from 'react';
import type { POST } from '@/app/api/assignments/[assignmentId]/submission/route';
import { FormError } from '@/components/ui/form-error';
import { callRoute } from '@/lib/client-api';
import { uploadFile } from '@/lib/upload';
import { useRequest } from '@/lib/use-request';

const MB = 1024 * 1024;
const { maxBytes, noteMax } = economyConfig.uploads;
const size = (bytes: number) => (bytes / MB).toFixed(1).replace(/\.0$/, '');
const ACCEPT = 'image/png,image/jpeg,image/webp,application/pdf,.docx,.pptx,.zip,audio/*,video/mp4,video/webm';

interface Props {
  assignmentId: string;
  text: string;
  link: string;
  sent: boolean;
}
export function UploadForm({ assignmentId, text, link, sent }: Props) {
  const t = useTranslations('upload');
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [note, setNote] = useState(text);
  const [progress, setProgress] = useState<number | null>(null);
  const { pending, result, run } = useRequest<{ id: string }>();
  const large = file !== null && file.size > maxBytes;
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const address = String(new FormData(event.currentTarget).get('link') ?? '');
    const answer = await run(async () => {
      const uploaded = file && (await uploadFile(file, 'work', setProgress));
      setProgress(null);
      if (uploaded && !uploaded.ok) return uploaded;
      return callRoute<typeof POST>(`/api/assignments/${assignmentId}/submission`, {
        text: note,
        link: address,
        file: uploaded ? { key: uploaded.data.key, name: file.name.slice(0, 120) } : null,
      });
    });
    if (!answer.ok) return;
    setFile(null);
    router.refresh();
  };
  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="space-y-1">
        <label htmlFor={`file-${assignmentId}`} className="text-sm font-medium">
          {t('file')}
        </label>
        <input
          key={sent && result?.ok ? 'sent' : 'new'}
          id={`file-${assignmentId}`}
          type="file"
          accept={ACCEPT}
          onChange={(event) => setFile(event.target.files?.[0] ?? null)}
          className="field py-2"
          aria-describedby={`rule-${assignmentId}`}
        />
        <p id={`rule-${assignmentId}`} className="text-muted text-sm">
          {t('allowed', { size: size(maxBytes) })}
        </p>
        {file && (
          <p role="status" className={`text-sm font-medium ${large ? 'text-danger' : ''}`}>
            {large ? t('tooLarge', { size: size(file.size), limit: size(maxBytes) }) : t('chosen', { name: file.name, size: size(file.size) })}
          </p>
        )}
      </div>
      <div className="space-y-1">
        <label htmlFor={`link-${assignmentId}`} className="text-sm font-medium">
          {t('link')}
        </label>
        <input id={`link-${assignmentId}`} name="link" type="url" inputMode="url" maxLength={500} defaultValue={link} className="field" />
      </div>
      <div className="space-y-1">
        <label htmlFor={`note-${assignmentId}`} className="text-sm font-medium">
          {t('note')}
        </label>
        <textarea
          id={`note-${assignmentId}`}
          rows={3}
          maxLength={noteMax}
          value={note}
          onChange={(event) => setNote(event.target.value)}
          className="field py-2"
        />
        <p className="text-muted text-right text-sm tabular-nums">
          {note.length}/{noteMax}
        </p>
      </div>
      {pending && progress !== null && (
        <div className="space-y-1">
          <progress max={100} value={progress} aria-label={t('progress', { percent: progress })} className="accent-primary h-3 w-full" />
          <p className="text-sm tabular-nums">{progress < 100 ? t('progress', { percent: progress }) : t('checking')}</p>
        </div>
      )}
      <FormError result={result} />
      <p role="status" className="text-success font-medium empty:hidden">
        {result?.ok && t('sent')}
      </p>
      <button type="submit" className="btn btn-primary" disabled={pending || large}>
        {sent ? t('resend') : t('send')}
      </button>
    </form>
  );
}
