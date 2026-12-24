'use client';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent, type ReactNode } from 'react';
import { FormError } from '@/components/ui/form-error';
import { callApi, type ApiResult } from '@/lib/client-api';

interface Props {
  path: string;
  method?: string;
  submit: string;
  success: string;
  extra?: Record<string, unknown>;
  nested?: boolean;
  keep?: boolean;
  className?: string;
  children: ReactNode;
}
const readForm = (form: HTMLFormElement): Record<string, unknown> => {
  const body: Record<string, unknown> = {};
  for (const item of form.elements) {
    if (!(item instanceof HTMLInputElement || item instanceof HTMLSelectElement || item instanceof HTMLTextAreaElement) || !item.name) continue;
    if (item instanceof HTMLInputElement && item.type === 'radio') {
      if (item.checked) body[item.name] = item.value;
    } else if (item instanceof HTMLInputElement && item.type === 'checkbox') {
      // Several boxes with one name and their own values form a list.
      if (item.dataset.list === undefined) body[item.name] = item.checked;
      else body[item.name] = [...((body[item.name] as string[] | undefined) ?? []), ...(item.checked ? [item.value] : [])];
    } else if (item instanceof HTMLInputElement && item.type === 'number') body[item.name] = item.value === '' ? null : item.valueAsNumber;
    else body[item.name] = item.value === '' && item.dataset.nullable !== undefined ? null : item.value;
  }
  return body;
};
/** `lesson.xp = 40` becomes `{ lesson: { xp: 40 } }`; numeric parts become list positions. */
const unflatten = (flat: Record<string, unknown>) => {
  const root: Record<string, unknown> = {};
  for (const [path, value] of Object.entries(flat)) {
    const parts = path.split('.');
    let target = root;
    parts.forEach((part, index) => {
      if (index === parts.length - 1) target[part] = value;
      else target = (target[part] ??= /^\d+$/.test(parts[index + 1]!) ? [] : {}) as Record<string, unknown>;
    });
  }
  return root;
};

/** Sends plain inputs rendered on the server as one JSON body. */
export function PostForm({ path, method = 'POST', submit, success, extra, nested, keep, className = 'space-y-4', children }: Props) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<ApiResult<unknown> | null>(null);
  const [requestKey, setRequestKey] = useState('');
  const send = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    setPending(true);
    // The same key is reused after a failure, so a repeated click never pays twice.
    const key = requestKey || crypto.randomUUID();
    setRequestKey(key);
    const body = readForm(form);
    const response = await callApi<unknown>(path, { ...(nested ? { value: unflatten(body) } : body), ...extra, requestKey: key }, method);
    setResult(response);
    setPending(false);
    if (!response.ok) return;
    setRequestKey('');
    if (!keep) form.reset();
    router.refresh();
  };
  return (
    <form onSubmit={send} className={className}>
      {children}
      <FormError result={result} />
      <p role="status" className="text-success text-sm empty:hidden">
        {result?.ok && success}
      </p>
      <button type="submit" className="btn btn-primary" disabled={pending}>
        {submit}
      </button>
    </form>
  );
}
