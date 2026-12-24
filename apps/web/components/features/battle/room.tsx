'use client';
import type { BattleResult, BattleView, ClientMessage } from '@voyage/shared';
import { Check, Copy, Crown, Share2, WifiOff, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useEffectEvent, useState } from 'react';
import { Avatar } from '@/components/hero/hero';
import { EMOTE_FACES, type EmoteKey } from '@/lib/emotes';
import { useCountdown } from '@/lib/realtime';
import { shareCard } from '@/lib/share-card';
import { playTone } from '@/lib/sound';
import { SoundToggle } from './sound-toggle';

type Emotes = Record<string, { key: string; at: number }>;
interface Props {
  view: BattleView;
  stamp: number;
  me: string;
  slots: (string | null)[];
  emotes: Emotes;
  send: (message: ClientMessage) => void;
}
const EMOTE_TIME = 2_500;

function Face({ emote }: { emote: { key: string; at: number } | undefined }) {
  const t = useTranslations('battle');
  const [gone, setGone] = useState(0);
  useEffect(() => {
    if (!emote) return;
    const timer = setTimeout(() => setGone(emote.at), EMOTE_TIME);
    return () => clearTimeout(timer);
  }, [emote]);
  if (!emote || gone === emote.at) return null;
  return (
    <span role="img" aria-label={t(`emote.${emote.key as EmoteKey}`)} className="text-3xl">
      {EMOTE_FACES[emote.key as EmoteKey]}
    </span>
  );
}

function Scoreboard({ view, me, emotes }: Pick<Props, 'view' | 'me' | 'emotes'>) {
  const t = useTranslations('battle');
  const lobby = view.phase === 'LOBBY';
  const rows = lobby ? view.players : [...view.players].sort((a, b) => Number(a.left) - Number(b.left) || b.score - a.score);
  return (
    <ul className="space-y-2" aria-label={t('players')}>
      {rows.map((player) => (
        <li
          key={player.id}
          className={`rounded-control flex min-h-14 items-center gap-3 px-3 py-1.5 ${player.id === me ? 'bg-primary text-primary-contrast font-bold' : 'bg-surface-2'} ${player.left ? 'opacity-70' : ''}`}
        >
          {player.loadout ? (
            <Avatar loadout={player.loadout} />
          ) : (
            <span className="bg-surface rounded-control text-text grid size-10 shrink-0 place-items-center text-xs font-bold" aria-hidden="true">
              BOT
            </span>
          )}
          <span className="min-w-0 flex-1 truncate">
            {player.id === me ? t('you') : player.name || t('botName')}
            {player.left && <span className="block text-sm font-medium">{t('left')}</span>}
          </span>
          <Face emote={emotes[player.id]} />
          {!player.online && !player.left && <WifiOff className="size-5" role="img" aria-label={t('offline')} />}
          {view.phase === 'QUESTION' && player.answered && <Check className="size-5" role="img" aria-label={t('answered')} />}
          {lobby ? (
            view.hostId === player.id && <Crown className="size-5" role="img" aria-label={t('host')} />
          ) : (
            <span className="tabular-nums">{player.score}</span>
          )}
        </li>
      ))}
    </ul>
  );
}

function Question({ view, stamp, send }: Pick<Props, 'view' | 'stamp' | 'send'>) {
  const t = useTranslations('battle');
  const question = view.question!;
  const [picked, setPicked] = useState<number | null>(null);
  const left = useCountdown(view.leftMs, view.phase === 'QUESTION' ? question.index : stamp);
  const [full] = useState(view.leftMs ?? 1);
  const chosen = question.chosen ?? picked;
  const open = view.phase === 'QUESTION' && chosen === null;
  const pick = (option: number) => {
    if (!open || option >= question.options.length) return;
    setPicked(option);
    send({ t: 'battle.answer', index: question.index, option });
  };
  const onKey = useEffectEvent((event: KeyboardEvent) => {
    if (/^[1-6]$/.test(event.key) && !event.ctrlKey && !event.metaKey && !event.altKey) pick(Number(event.key) - 1);
  });
  useEffect(() => {
    const listen = (event: KeyboardEvent) => onKey(event);
    window.addEventListener('keydown', listen);
    return () => window.removeEventListener('keydown', listen);
  }, []);
  const right = question.answer;
  const sound = useEffectEvent(() => playTone(chosen === right ? 'good' : 'bad'));
  useEffect(() => {
    if (right !== null) sound();
  }, [right]);
  return (
    <section className="card space-y-4">
      <div className="flex items-center justify-between font-bold tabular-nums">
        <span>{t('question', { number: question.index + 1, total: question.total })}</span>
        <span className={left < 3_000 && view.phase === 'QUESTION' ? 'text-danger' : ''}>
          {view.phase === 'QUESTION' ? t('seconds', { count: Math.ceil(left / 1000) }) : ''}
        </span>
      </div>
      <div className="bg-surface-2 h-2 overflow-hidden rounded-full" aria-hidden="true">
        <div className="bg-accent h-full" style={{ width: view.phase === 'QUESTION' ? `${Math.min(100, (left / full) * 100)}%` : '0%' }} />
      </div>
      <h2 className="text-xl font-bold break-words sm:text-2xl">{question.prompt}</h2>
      <ol className="grid gap-3 sm:grid-cols-2">
        {question.options.map((option, index) => {
          const tone =
            right === index
              ? 'bg-success text-bg border-success'
              : right !== null && chosen === index
                ? 'bg-danger text-bg border-danger'
                : chosen === index
                  ? 'bg-primary text-primary-contrast border-primary'
                  : 'bg-surface-2 border-border-strong';
          return (
            <li key={index}>
              <button
                type="button"
                aria-pressed={chosen === index}
                disabled={!open}
                onClick={() => pick(index)}
                className={`rounded-control flex min-h-14 w-full items-center gap-3 border px-4 py-2 text-left font-semibold ${tone}`}
              >
                <span className="opacity-80 tabular-nums" aria-hidden="true">
                  {index + 1}
                </span>
                <span className="min-w-0 flex-1 break-words">{option}</span>
                {right === index && <Check className="size-5 shrink-0" role="img" aria-label={t('rightAnswer')} />}
                {right !== null && chosen === index && chosen !== right && <X className="size-5 shrink-0" role="img" aria-label={t('wrongAnswer')} />}
              </button>
            </li>
          );
        })}
      </ol>
      <p role="status" className="min-h-6 font-medium">
        {right !== null ? t(chosen === right ? 'correct' : chosen === null ? 'missed' : 'incorrect') : chosen !== null ? t('waiting') : ''}
      </p>
    </section>
  );
}

function Results({ view, me, send }: Pick<Props, 'view' | 'me' | 'send'>) {
  const t = useTranslations('battle');
  const mine = view.results?.find((row: BattleResult) => row.id === me);
  const self = view.players.find((player) => player.id === me);
  if (!mine || !self)
    return (
      <section className="card">
        <p role="status">{t('counting')}</p>
      </section>
    );
  const title = mine.won ? t('won') : t('place', { rank: mine.rank });
  return (
    <section className="card space-y-4 text-center">
      <div role="status" className="space-y-1">
        <h2 className="font-display text-primary text-3xl font-extrabold">{title}</h2>
        <p className="text-lg tabular-nums">{t('summary', { score: self.score, correct: self.correct, total: view.question?.total ?? 10 })}</p>
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        {view.bot ? (
          <p className="text-muted">{t('botNote')}</p>
        ) : (
          <>
            {mine.coins > 0 && <span className="bg-surface-2 text-coin rounded-control px-4 py-2 font-bold tabular-nums">+{mine.coins} COIN</span>}
            <span className="bg-surface-2 rounded-control px-4 py-2 font-bold tabular-nums">+{mine.bolts} ⚡</span>
            <span className="bg-surface-2 rounded-control px-4 py-2 font-bold tabular-nums">
              +{mine.xp} {t('xp')}
            </span>
          </>
        )}
        {mine.firstWin && <span className="bg-surface-2 text-coin rounded-control px-4 py-2 font-bold">{t('firstWin')}</span>}
        {mine.flawless && <span className="bg-surface-2 text-success rounded-control px-4 py-2 font-bold">{t('flawless')}</span>}
      </div>
      <div className="flex flex-wrap justify-center gap-3">
        <button type="button" className="btn btn-primary" disabled={self.again || view.players.length < 2} onClick={() => send({ t: 'battle.rematch' })}>
          {self.again ? t('rematchWait') : t('rematch')}
        </button>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={() =>
            void shareCard({
              kicker: 'Battle',
              title,
              text: `${t(`track.${view.track}`)}, ${t(`level.${view.difficulty}`)}: ${self.score}`,
              footer: t('shareFooter'),
            })
          }
        >
          <Share2 className="size-5" aria-hidden="true" />
          {t('share')}
        </button>
        <button type="button" className="btn btn-secondary" onClick={() => send({ t: 'battle.leave' })}>
          {t('toBattle')}
        </button>
      </div>
    </section>
  );
}

export function BattleRoom({ view, stamp, me, slots, emotes, send }: Props) {
  const t = useTranslations('battle');
  const [copied, setCopied] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const left = useCountdown(view.leftMs, view.phase);
  const playing = view.phase !== 'LOBBY' && view.phase !== 'DONE';
  useEffect(() => {
    if (view.phase === 'COUNTDOWN') playTone('start');
  }, [view.phase]);
  const copy = async () => {
    await navigator.clipboard.writeText(`${window.location.origin}/battle?join=${view.code}`);
    setCopied(true);
  };
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <p className="mr-auto text-lg font-bold">
          {t(`track.${view.track}`)}, {t(`level.${view.difficulty}`)}
        </p>
        <SoundToggle />
        {view.phase !== 'DONE' &&
          (leaving && playing ? (
            <>
              <span className="text-danger text-sm font-medium">{t('leaveWarning')}</span>
              <button type="button" className="btn btn-primary" onClick={() => send({ t: 'battle.leave' })}>
                {t('leaveYes')}
              </button>
              <button type="button" className="btn btn-secondary" onClick={() => setLeaving(false)}>
                {t('stay')}
              </button>
            </>
          ) : (
            <button type="button" className="btn btn-secondary" onClick={() => (playing ? setLeaving(true) : send({ t: 'battle.leave' }))}>
              {t('leave')}
            </button>
          ))}
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
        {view.phase === 'LOBBY' ? (
          <section className="card space-y-4">
            <h2 className="text-xl font-bold">{t('lobby', { count: view.players.length, total: view.seats })}</h2>
            <p>
              {t('codeLabel')}: <span className="font-mono text-3xl font-bold">{view.code}</span>
            </p>
            {view.scope !== 'ALL' && <p className="text-muted">{t(`scope.${view.scope}`)}</p>}
            <div className="flex flex-wrap gap-3">
              <button type="button" className="btn btn-secondary" onClick={() => void copy()}>
                <Copy className="size-5" aria-hidden="true" />
                {copied ? t('copied') : t('copyLink')}
              </button>
              {view.hostId === me && view.seats > 2 && (
                <button type="button" className="btn btn-primary" disabled={view.players.length < 2} onClick={() => send({ t: 'battle.start' })}>
                  {t('startNow')}
                </button>
              )}
            </div>
            <p role="status" className="text-muted">
              {t('lobbyWait')}
            </p>
          </section>
        ) : view.phase === 'COUNTDOWN' ? (
          <section className="card grid min-h-64 place-items-center">
            <p role="status" className="font-display text-primary text-8xl font-extrabold tabular-nums">
              {Math.max(1, Math.min(3, Math.ceil(left / 1000)))}
            </p>
          </section>
        ) : view.phase === 'DONE' ? (
          <Results view={view} me={me} send={send} />
        ) : (
          <Question key={view.question!.index} view={view} stamp={stamp} send={send} />
        )}
        <div className="space-y-4">
          <Scoreboard view={view} me={me} emotes={emotes} />
          {playing && (
            <div role="group" aria-label={t('emotes')} className="grid grid-cols-4 gap-2">
              {slots.map(
                (key, slot) =>
                  key && (
                    <button
                      key={slot}
                      type="button"
                      aria-label={t(`emote.${key as EmoteKey}`)}
                      onClick={() => send({ t: 'battle.emote', slot })}
                      className="bg-surface-2 rounded-control min-h-14 text-2xl"
                    >
                      {EMOTE_FACES[key as EmoteKey]}
                    </button>
                  ),
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
