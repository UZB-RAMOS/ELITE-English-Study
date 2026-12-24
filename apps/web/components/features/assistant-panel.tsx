'use client';
import { isAllowedLink } from '@voyage/shared';
import { Send } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { Dialog } from '@/components/ui/dialog';
import { FormError } from '@/components/ui/form-error';
import { Markdown } from '@/components/ui/markdown';
import { callApi, type ApiResult } from '@/lib/client-api';

interface Message {
  id: string;
  fromUser: boolean;
  body: string;
  demo: boolean;
}
interface State {
  configured: boolean;
  used: number;
  limit: number;
  messages: Message[];
}
type Line = { text: string } | { done: true; demo: boolean } | { error: 'REFUSED' | 'FAILED' };
const MAX = 1000;
/** The model may invent addresses, so only known hosts stay clickable. */
const safeLinks = (text: string) =>
  text.replace(/\[([^\]]+)\]\((https:\/\/[^)\s]+)\)/g, (all: string, label: string, url: string) => (isAllowedLink(url) ? all : label));

const read = async (response: Response, onLine: (line: Line) => void) => {
  const reader = response.body!.pipeThrough(new TextDecoderStream()).getReader();
  let rest = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return;
    const lines = (rest + value).split('\n');
    rest = lines.pop()!;
    for (const line of lines) onLine(JSON.parse(line) as Line);
  }
};

export default function AssistantPanel({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const t = useTranslations('assistant');
  const common = useTranslations('common');
  const end = useRef<HTMLDivElement>(null);
  const busy = useRef(false);
  const [state, setState] = useState<State | null>(null);
  const [text, setText] = useState('');
  const [answer, setAnswer] = useState<string | null>(null);
  const [result, setResult] = useState<ApiResult<unknown> | null>(null);
  const [problem, setProblem] = useState<'REFUSED' | 'FAILED' | null>(null);
  const count = state?.messages.length ?? 0;
  useEffect(() => {
    if (open) end.current?.scrollIntoView({ block: 'end' });
  }, [open, count, answer]);
  useEffect(() => {
    // An answer that is still arriving survives closing and opening the window.
    if (!open || busy.current) return;
    void callApi<State>('/api/assistant', undefined, 'GET').then((response) => {
      if (response.ok) setState(response.data);
      setResult(response);
    });
  }, [open]);
  const ask = async () => {
    const question = text.trim();
    if (!state || !question || answer !== null) return;
    busy.current = true;
    const key = `local-${state.messages.length}`;
    setResult(null);
    setProblem(null);
    setText('');
    setAnswer('');
    setState({ ...state, used: state.used + 1, messages: [...state.messages, { id: key, fromUser: true, body: question, demo: false }] });
    const undo = () => {
      setText(question);
      setState(state);
    };
    let [full, outcome, demo] = ['', 'FAILED' as 'OK' | 'REFUSED' | 'FAILED', false];
    try {
      const response = await fetch('/api/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: question }),
      });
      if (!response.ok) {
        const { error } = (await response.json()) as { error: { code: 'INTERNAL' } };
        setResult({ ok: false, code: error.code });
        undo();
        setAnswer(null);
        busy.current = false;
        return;
      }
      await read(response, (line) => {
        if ('text' in line) setAnswer((full += line.text));
        else if ('done' in line) [outcome, demo] = ['OK', line.demo];
        else outcome = line.error;
      });
    } catch {
      /* The connection broke; the outcome stays FAILED. */
    }
    if (outcome === 'OK') setState((now) => now && { ...now, messages: [...now.messages, { id: `${key}-answer`, fromUser: false, body: full, demo }] });
    else {
      setProblem(outcome);
      if (outcome === 'FAILED') undo();
    }
    setAnswer(null);
    busy.current = false;
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    void ask();
  };
  const onKey = (event: KeyboardEvent) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      void ask();
    }
  };
  const clear = async () => {
    const response = await callApi('/api/assistant', undefined, 'DELETE');
    setResult(response);
    if (response.ok && state) setState({ ...state, messages: [] });
  };
  const bubble = (own: boolean) =>
    `rounded-card max-w-[90%] px-4 py-3 ${own ? 'bg-primary text-primary-contrast ml-auto whitespace-pre-line break-words' : 'bg-surface-2'}`;
  const left = state ? Math.max(0, state.limit - state.used) : 0;
  return (
    <Dialog title={t('title')} variant="panel" open={open} onOpenChange={onOpenChange}>
      <div className="flex min-h-[60dvh] flex-col gap-4 sm:min-h-80">
        {state && !state.configured && <p className="bg-surface-2 rounded-card p-4 font-medium">{t('notConfigured')}</p>}
        {state?.configured && count === 0 && answer === null && <p className="text-muted">{t('hello')}</p>}
        <ul aria-label={t('history')} aria-busy={answer !== null} className="flex-1 space-y-3">
          {state?.messages.map((message) => (
            <li key={message.id} className={bubble(message.fromUser)}>
              {message.fromUser ? message.body : <Markdown text={safeLinks(message.body)} />}
              {message.demo && <span className="text-warning mt-1 block text-sm font-semibold">{common('demo')}</span>}
            </li>
          ))}
          {answer !== null && (
            <li className={bubble(false)}>{answer ? <Markdown text={safeLinks(answer)} /> : <span className="text-muted">{t('thinking')}</span>}</li>
          )}
        </ul>
        <p role="alert" className="text-danger text-sm empty:hidden">
          {problem && t(`problem.${problem}`)}
        </p>
        <FormError result={result} />
        <div ref={end} />
        {state?.configured && (
          <form onSubmit={submit} className="bg-surface sticky -bottom-5 -mb-2 space-y-2 pt-2 pb-5">
            <div className="flex items-end gap-2">
              <label className="min-w-0 flex-1">
                <span className="sr-only">{t('prompt')}</span>
                <textarea
                  rows={2}
                  maxLength={MAX}
                  value={text}
                  onChange={(event) => setText(event.target.value)}
                  onKeyDown={onKey}
                  placeholder={t('prompt')}
                  className="field resize-none py-2"
                />
              </label>
              <button
                type="submit"
                aria-label={t('send')}
                disabled={!text.trim() || answer !== null || left === 0}
                className="btn btn-primary size-12 shrink-0 p-0!"
              >
                <Send className="size-5" aria-hidden="true" />
              </button>
            </div>
            <div className="text-muted flex flex-wrap items-center justify-between gap-x-3 text-sm">
              <span className="tabular-nums">{t('left', { left, limit: state.limit })}</span>
              {count > 0 && answer === null && (
                <button type="button" onClick={clear} className="text-accent min-h-11 font-medium underline">
                  {t('clear')}
                </button>
              )}
            </div>
            <p className="text-muted text-sm">{t('note')}</p>
          </form>
        )}
      </div>
    </Dialog>
  );
}
