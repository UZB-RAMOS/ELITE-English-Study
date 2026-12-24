'use client';
import { LINK_HOSTS, MAX_IMAGES } from '@voyage/shared';
import { ImagePlus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState, type FormEvent } from 'react';
import { AudioPlayer } from '@/components/practice/audio-player';
import { Recorder, type Voice } from '@/components/practice/recorder';
import { FormError } from '@/components/ui/form-error';
import { callApi } from '@/lib/client-api';
import { toast } from '@/lib/toast';
import { uploadFile, type Uploaded } from '@/lib/upload';
import { useRequest } from '@/lib/use-request';

interface Saved {
  title: string;
  description: string;
  link: string | null;
  images: Uploaded[];
  audio: string | null;
}
interface Props {
  contestId: string;
  kind: 'SPEAKING' | 'SPELLING_BEE' | 'DEBATE' | 'VIDEO';
  captain: boolean;
  saved: Saved | null;
  recordings: { maxSeconds: number; keepDays: number };
}
export function SubmissionForm({ contestId, kind, captain, saved, recordings }: Props) {
  const t = useTranslations('contest');
  const practice = useTranslations('practice');
  const router = useRouter();
  const [images, setImages] = useState(saved?.images ?? []);
  const [voice, setVoice] = useState<Voice | null>(null);
  const [consent, setConsent] = useState(false);
  const { pending, result, run } = useRequest<unknown>();
  const send = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const final = (event.nativeEvent as SubmitEvent).submitter?.dataset.final === 'true';
    const data = new FormData(event.currentTarget);
    const text = (name: string) => String(data.get(name) ?? '').trim();
    const answer = await run(async () => {
      const sound = voice && consent ? await uploadFile(voice.blob, 'audio') : null;
      if (sound && !sound.ok) return sound;
      const body = {
        title: text('title'),
        description: text('description'),
        link: text('link') || null,
        images: images.map((image) => image.key),
        audioKey: sound?.data.key ?? null,
        consent,
        final,
      };
      return callApi(`/api/contests/${contestId}/submission`, body, 'PUT');
    });
    if (!answer.ok) return;
    toast(t(final ? 'submitted' : 'saved'));
    router.refresh();
  };
  const add = async (file: File | undefined) => {
    if (!file) return;
    const uploaded = await run(() => uploadFile(file, 'image'));
    if (uploaded.ok) setImages((now) => [...now, uploaded.data as Uploaded]);
  };
  return (
    <form onSubmit={send} className="card space-y-4">
      <label className="grid gap-1 text-sm font-medium">
        <span>{t('field.title')}</span>
        <input name="title" defaultValue={saved?.title} required minLength={2} maxLength={120} className="field" />
      </label>
      <label className="grid gap-1 text-sm font-medium">
        <span>{t('field.description')}</span>
        <textarea name="description" defaultValue={saved?.description} required minLength={10} maxLength={3000} rows={6} className="field py-2" />
      </label>
      <label className="grid gap-1 text-sm font-medium">
        <span>{t(kind === 'VIDEO' ? 'field.video' : 'field.link')}</span>
        <input name="link" type="url" defaultValue={saved?.link ?? ''} maxLength={300} placeholder="https://" aria-describedby="link-note" className="field" />
        <span id="link-note" className="text-muted font-normal">
          {t('linkNote', { hosts: LINK_HOSTS.join(', ') })}
        </span>
      </label>
      {kind !== 'VIDEO' && (
        <fieldset className="space-y-3">
          <legend className="text-sm font-medium">{t('field.audio')}</legend>
          <p className="text-muted text-sm">{t('audioNote')}</p>
          {saved?.audio && !voice && <AudioPlayer src={saved.audio} />}
          <label className="flex cursor-pointer items-start gap-3">
            <input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} className="accent-primary mt-1 size-5 shrink-0" />
            <span className="text-sm">{practice('consent', { days: recordings.keepDays })}</span>
          </label>
          <Recorder maxSeconds={recordings.maxSeconds} disabled={!consent || pending} onChange={setVoice} />
        </fieldset>
      )}
      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">{t('field.images')}</legend>
        <ul className="flex flex-wrap gap-3 empty:hidden">
          {images.map((image, index) => (
            <li key={image.key} className="space-y-1">
              {/* eslint-disable-next-line @next/next/no-img-element -- a private file with a signed address */}
              <img src={image.url} alt={t('picture', { number: index + 1 })} className="bg-surface-2 rounded-control h-28 w-44 object-cover" />
              <button
                type="button"
                onClick={() => setImages(images.filter((item) => item.key !== image.key))}
                className="text-danger min-h-11 text-sm font-medium"
              >
                {t('removePicture', { number: index + 1 })}
              </button>
            </li>
          ))}
        </ul>
        {images.length < MAX_IMAGES && (
          <label className="btn btn-secondary cursor-pointer focus-within:outline-3">
            <ImagePlus className="size-5" aria-hidden="true" />
            {t('addPicture')}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              disabled={pending}
              onChange={(event) => {
                void add(event.target.files?.[0]);
                event.target.value = '';
              }}
              className="sr-only"
            />
          </label>
        )}
      </fieldset>
      <FormError result={result} />
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" className="btn btn-secondary" disabled={pending}>
          {t('saveDraft')}
        </button>
        {captain ? (
          <button type="submit" data-final="true" className="btn btn-primary" disabled={pending}>
            {t('submitFinal')}
          </button>
        ) : (
          <p className="text-muted text-sm">{t('captainSubmits')}</p>
        )}
      </div>
    </form>
  );
}
