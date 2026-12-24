'use client';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState, type FormEvent } from 'react';
import { Dialog } from '@/components/ui/dialog';
import { FormError } from '@/components/ui/form-error';
import { callApi } from '@/lib/client-api';
import { toast } from '@/lib/toast';
import { useRequest } from '@/lib/use-request';

/** Asks for a new day and time. The server checks that the group and the teacher are free. */
export function MoveLesson({ id, group, day, time, today }: { id: string; group: string; day: string; time: string; today: string }) {
  const t = useTranslations('admin');
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const { pending, result, run } = useRequest<unknown>();
  const send = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const answer = await run(() => callApi(`/api/admin/sessions/${id}`, { day: form.get('day'), time: form.get('time') }, 'PUT'));
    if (!answer.ok) return;
    setOpen(false);
    toast(t('timetable.moved'));
    router.refresh();
  };
  return (
    <Dialog
      title={t('timetable.moveTitle', { group })}
      description={t('timetable.moveText')}
      open={open}
      onOpenChange={setOpen}
      trigger={
        <button type="button" className="text-accent min-h-11 text-sm font-medium underline">
          {t('timetable.move')}
          <span className="sr-only">{` ${group}, ${time}`}</span>
        </button>
      }
    >
      <form onSubmit={send} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <label className="grid gap-1 text-sm font-medium">
            <span>{t('day')}</span>
            <input type="date" name="day" required min={today} defaultValue={day} className="field" />
          </label>
          <label className="grid gap-1 text-sm font-medium">
            <span>{t('timetable.time')}</span>
            <input type="time" name="time" required defaultValue={time} className="field" />
          </label>
        </div>
        <FormError result={result} />
        <button type="submit" className="btn btn-primary w-full" disabled={pending}>
          {t('timetable.move')}
        </button>
      </form>
    </Dialog>
  );
}
