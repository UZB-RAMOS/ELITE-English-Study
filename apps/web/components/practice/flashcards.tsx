'use client';
import { CARD_ANSWERS, type CardAnswer } from '@voyage/shared';
import { Volume2 } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Mascot } from '@/components/ui/mascot';
import type { POST } from '@/app/api/practice/cards/route';
import { callRoute } from '@/lib/client-api';
import { toast } from '@/lib/toast';

export interface Card {
  id: string;
  lemma: string;
  ipa: string;
  partOfSpeech: string;
  meaningUz: string;
  meaningRu: string;
  example: string;
  audio: string | null;
  box: number;
  answer: CardAnswer | null;
}
const QUEUE = 'card-answers';
const TONE: Record<CardAnswer, string> = { KNOW: 'bg-success text-bg', UNSURE: 'bg-warning text-bg', FORGOT: 'bg-danger text-bg' };
type Waiting = { wordId: string; answer: CardAnswer }[];
const readQueue = (): Waiting => JSON.parse(localStorage.getItem(QUEUE) ?? '[]') as Waiting;
const post = (entry: Waiting[number]) => callRoute<typeof POST>('/api/practice/cards', entry);

/** One card at a time. Answers given without a connection wait in this browser and are sent later. */
export function FlashcardSession({ cards }: { cards: Card[] }) {
  const t = useTranslations();
  const locale = useLocale();
  const router = useRouter();
  const [answers, setAnswers] = useState<Record<string, CardAnswer>>(() =>
    Object.fromEntries(cards.flatMap((card) => (card.answer ? [[card.id, card.answer]] : []))),
  );
  const [open, setOpen] = useState(false);
  const [waiting, setWaiting] = useState(0);
  const [reward, setReward] = useState({ coins: 0, xp: 0 });
  const busy = useRef(false);
  const sound = useRef<HTMLAudioElement | null>(null);
  const card = cards.find((item) => !answers[item.id]);

  const listen = useCallback(() => {
    if (!card?.audio) return;
    sound.current?.pause();
    sound.current = new Audio(card.audio);
    void sound.current.play().catch(() => undefined);
  }, [card]);
  const flush = useCallback(async () => {
    for (const entry of readQueue()) {
      const result = await post(entry);
      if (!result.ok && result.code === 'OFFLINE') break;
      localStorage.setItem(QUEUE, JSON.stringify(readQueue().slice(1)));
      if (result.ok && result.data.finished) setReward({ coins: result.data.coins, xp: result.data.xp });
    }
    setWaiting(readQueue().length);
  }, []);
  useEffect(() => {
    const send = () => void flush();
    const first = setTimeout(send, 0);
    window.addEventListener('online', send);
    return () => {
      clearTimeout(first);
      window.removeEventListener('online', send);
    };
  }, [flush]);

  const answer = useCallback(
    async (value: CardAnswer) => {
      if (!card || busy.current) return;
      busy.current = true;
      const entry = { wordId: card.id, answer: value };
      const result = await post(entry);
      busy.current = false;
      if (!result.ok && result.code === 'OFFLINE') {
        localStorage.setItem(QUEUE, JSON.stringify([...readQueue(), entry]));
        setWaiting(readQueue().length);
      } else if (!result.ok && result.code !== 'ALREADY_DONE') return toast(t(`errors.${result.code}`), 'bad');
      setAnswers((before) => ({ ...before, [card.id]: value }));
      setOpen(false);
      if (result.ok && result.data.finished) {
        setReward({ coins: result.data.coins, xp: result.data.xp });
        router.refresh();
      }
    },
    [card, router, t],
  );
  useEffect(() => {
    const press = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey || (event.target as HTMLElement).closest('input, textarea, select, [role=dialog]')) return;
      const index = ['1', '2', '3'].indexOf(event.key);
      if (event.key === ' ' && !(event.target as HTMLElement).closest('button, a')) {
        event.preventDefault();
        setOpen((value) => !value);
      } else if (index >= 0 && open) void answer(CARD_ANSWERS[index]!);
      else if (event.key.toLowerCase() === 'a') listen();
    };
    window.addEventListener('keydown', press);
    return () => window.removeEventListener('keydown', press);
  }, [answer, listen, open]);

  const offline = waiting > 0 && (
    <p role="status" className="text-warning font-medium">
      {t('cards.saved', { count: waiting })}
    </p>
  );
  if (!card) {
    const know = Object.values(answers).filter((value) => value === 'KNOW').length;
    return (
      <div className="card flex flex-col items-center gap-3 py-8 text-center">
        <Mascot pose="cheer" className="size-44" />
        <h2 className="text-2xl font-bold">{t('cards.finished')}</h2>
        <p>{t('cards.finishedText', { know, other: cards.length - know })}</p>
        {reward.xp + reward.coins > 0 && <p className="text-lg font-bold">{t('cards.reward', reward)}</p>}
        {offline}
        <Link href="/practice" className="btn btn-primary">
          {t('practice.back')}
        </Link>
      </div>
    );
  }
  const done = cards.length - cards.filter((item) => !answers[item.id]).length;
  const [first, second] = locale === 'ru' ? [card.meaningRu, card.meaningUz] : [card.meaningUz, card.meaningRu];
  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <div className="text-muted flex justify-between text-sm tabular-nums">
          <p>{t('cards.count', { current: done + 1, total: cards.length })}</p>
          <p>{card.box ? t('cards.box', { box: card.box }) : t('cards.fresh')}</p>
        </div>
        <div className="bg-surface-2 h-2 overflow-hidden rounded-full" aria-hidden="true">
          <div className="bg-sun h-full origin-left rounded-full transition-transform duration-200" style={{ transform: `scaleX(${done / cards.length})` }} />
        </div>
      </div>
      {/* The key gives every word a new card, so the next one always starts face up. */}
      <div key={card.id} className="flip min-h-96" data-open={open || undefined}>
        <div className="flip-face tile poster-cream flex flex-col justify-between gap-4" inert={open}>
          <p>
            <span lang="en">{card.ipa}</span> {card.partOfSpeech}
          </p>
          <p lang="en" className="font-display display-2">
            {card.lemma}
          </p>
          <div className="min-h-11">
            {card.audio && (
              <button type="button" className="btn btn-poster" onClick={listen}>
                <Volume2 className="size-5" aria-hidden="true" />
                {t('cards.listen')}
              </button>
            )}
          </div>
        </div>
        <div className="flip-face flip-back tile flex flex-col justify-between gap-4" inert={!open} aria-live="polite">
          {open && (
            <>
              <p lang="en" className="text-2xl font-bold">
                {card.lemma}
              </p>
              <div className="space-y-2">
                <p className="font-display display-2">{first}</p>
                <p className="text-xl">{second}</p>
              </div>
              <p lang="en" className="text-lg">
                {card.example}
              </p>
            </>
          )}
        </div>
      </div>
      {open ? (
        <div className="grid gap-2 sm:grid-cols-3">
          {CARD_ANSWERS.map((value) => (
            <button key={value} type="button" className={`btn min-h-14 ${TONE[value]}`} onClick={() => void answer(value)}>
              {t(`cards.answer.${value}`)}
            </button>
          ))}
        </div>
      ) : (
        <button type="button" className="btn btn-primary min-h-14 w-full" onClick={() => setOpen(true)}>
          {t('cards.flip')}
        </button>
      )}
      {offline}
      <p className="text-muted text-sm max-md:hidden">{t('cards.keys')}</p>
    </div>
  );
}
