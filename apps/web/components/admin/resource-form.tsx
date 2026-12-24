'use client';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState, type FormEvent } from 'react';
import { AudioField } from '@/components/admin/audio-field';
import { fieldLabel } from '@/components/admin/field-label';
import { FormError } from '@/components/ui/form-error';
import type { Field } from '@/lib/admin/resources';
import { callApi, type ApiResult } from '@/lib/client-api';
import type { AdminOption } from '@/lib/message-keys';

export type FormField = Omit<Field, 'schema'> & { options?: readonly string[] };
interface Props {
  resource: string;
  id: string | null;
  fields: FormField[];
  relations: Record<string, { id: string; label: string }[]>;
  values: Record<string, unknown>;
}

/** Local Tashkent time for <input type="datetime-local">. */
const toLocal = (value: unknown) => (value ? new Date(new Date(String(value)).getTime() + 5 * 3_600_000).toISOString().slice(0, 16) : '');
const toText = (field: FormField, value: unknown): string => {
  if (value === null || value === undefined) return field.type === 'json' ? '[]' : '';
  if (field.type === 'datetime') return toLocal(value);
  if (field.type === 'lines') return (value as string[]).join('\n');
  if (field.type === 'numbers') return (value as number[]).join(', ');
  return field.type === 'json' ? JSON.stringify(value, null, 2) : String(value);
};
/** Returns `undefined` when the text cannot be read, which the server then reports as a bad field. */
const fromText = (field: FormField, text: string, checked: boolean): unknown => {
  if (field.type === 'boolean') return checked;
  if (field.type === 'lines')
    return text
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);
  if (field.type === 'numbers')
    return text
      .split(/[\s,]+/)
      .filter(Boolean)
      .map(Number);
  if (field.type === 'json') {
    try {
      return JSON.parse(text);
    } catch {
      return undefined;
    }
  }
  if (text === '' && field.optional && field.type !== 'textarea') return null;
  if (field.type === 'number') return text === '' ? undefined : Number(text);
  return field.type === 'datetime' ? (text ? `${text}:00+05:00` : undefined) : text;
};

export function ResourceForm({ resource, id, fields, relations, values }: Props) {
  const t = useTranslations('admin');
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<ApiResult<{ id: string }> | null>(null);
  const bad = result && !result.ok ? Object.keys(result.fields ?? {}) : [];
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const row = Object.fromEntries(
      fields.map((field) => {
        const input = form.elements.namedItem(field.name) as HTMLInputElement;
        return [field.name, fromText(field, input.value, input.checked)];
      }),
    );
    setPending(true);
    const base = `/api/admin/resources/${resource}`;
    const response = id ? await callApi<{ id: string }>(`${base}/${id}`, { row }, 'PUT') : await callApi<{ id: string }>(base, { row });
    setResult(response);
    setPending(false);
    if (response.ok) {
      router.push(`/admin/data/${resource}`);
      router.refresh();
    }
  };
  return (
    <form onSubmit={submit} className="card max-w-3xl space-y-4">
      {fields.map((field) => {
        const key = `field-${field.name}`;
        const label = fieldLabel(t, field.name);
        const common = {
          id: key,
          name: field.name,
          'aria-invalid': bad.includes(field.name) || undefined,
          'aria-describedby': bad.includes(field.name) ? `${key}-error` : undefined,
          className: 'field aria-invalid:border-danger',
        };
        const value = values[field.name];
        const choices =
          field.type === 'relation' ? relations[field.name]! : field.options?.map((option) => ({ id: option, label: t(`option.${option as AdminOption}`) }));
        if (field.type === 'boolean')
          return (
            <label key={key} className="flex min-h-11 items-center gap-3 font-medium">
              <input
                type="checkbox"
                name={field.name}
                defaultChecked={value === undefined ? field.name === 'active' : Boolean(value)}
                className="accent-primary size-5"
              />
              {label}
            </label>
          );
        return (
          <div key={key} className="space-y-1">
            <label htmlFor={key} className="text-sm font-medium">
              {label}
              {!field.optional && <span aria-hidden="true"> *</span>}
            </label>
            {choices ? (
              <select {...common} defaultValue={String(value ?? '')} required={!field.optional}>
                <option value="">{field.optional ? '—' : t('choose')}</option>
                {choices.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.label}
                  </option>
                ))}
              </select>
            ) : field.type === 'textarea' || field.type === 'lines' || field.type === 'json' ? (
              <textarea
                {...common}
                rows={field.type === 'textarea' ? 5 : 6}
                defaultValue={toText(field, value)}
                maxLength={field.type === 'textarea' ? field.max : undefined}
                required={!field.optional}
                className={`${common.className} py-2 ${field.type === 'json' ? 'font-mono text-sm' : ''}`}
              />
            ) : field.type === 'audio' ? (
              <AudioField {...common} defaultValue={toText(field, value)} />
            ) : (
              <input
                {...common}
                type={field.type === 'number' ? 'number' : field.type === 'datetime' ? 'datetime-local' : 'text'}
                min={field.type === 'number' ? field.min : undefined}
                max={field.type === 'number' ? field.max : undefined}
                maxLength={field.type === 'text' ? field.max : undefined}
                defaultValue={toText(field, value)}
                required={!field.optional}
              />
            )}
            {field.type === 'lines' && <p className="text-muted text-sm">{t('linesHint')}</p>}
            {field.name === 'weekdays' && <p className="text-muted text-sm">{t('weekdaysHint')}</p>}
            {bad.includes(field.name) && (
              <p id={`${key}-error`} className="text-danger text-sm">
                {t('badField')}
              </p>
            )}
          </div>
        );
      })}
      <FormError result={result} />
      <button type="submit" className="btn btn-primary" disabled={pending}>
        {t('save')}
      </button>
    </form>
  );
}
