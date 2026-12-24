'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Dialog } from '@/components/ui/dialog';
import { FormError } from '@/components/ui/form-error';
import { callApi } from '@/lib/client-api';
import { toast } from '@/lib/toast';
import { useRequest } from '@/lib/use-request';

interface Props {
  label: string;
  path: string;
  method?: string;
  body?: unknown;
  className?: string;
  disabled?: boolean;
  /** `typed` makes the person write a word first: for steps that cannot be undone. */
  confirm?: { title: string; text: string; typed?: { word: string; label: string } };
  /** Shown for a moment after success. */
  done?: string;
  after?: string;
}

/** A button that performs one server action and refreshes the page. `confirm` asks first. */
export function ActionButton({ label, path, method = 'POST', body, className = 'btn btn-secondary', disabled, confirm, done, after }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [word, setWord] = useState('');
  const { pending, result, run } = useRequest<unknown>();
  const act = async () => {
    const answer = await run(() => callApi(path, body, method));
    if (!answer.ok) return;
    setOpen(false);
    if (done) toast(done);
    if (after) router.push(after);
    router.refresh();
  };
  if (!confirm)
    return (
      <div className="space-y-1">
        <button type="button" className={className} disabled={disabled || pending} onClick={act}>
          {label}
        </button>
        <FormError result={result} />
      </div>
    );
  return (
    <Dialog
      title={confirm.title}
      description={confirm.text}
      open={open}
      onOpenChange={setOpen}
      trigger={
        <button type="button" className={className} disabled={disabled}>
          {label}
        </button>
      }
    >
      {confirm.typed && (
        <label className="grid gap-1 text-sm font-medium">
          <span>{confirm.typed.label}</span>
          <input value={word} onChange={(event) => setWord(event.target.value)} autoComplete="off" className="field" />
        </label>
      )}
      <FormError result={result} />
      <button type="button" className="btn btn-primary mt-2 w-full" disabled={pending || (confirm.typed && word.trim() !== confirm.typed.word)} onClick={act}>
        {label}
      </button>
    </Dialog>
  );
}
