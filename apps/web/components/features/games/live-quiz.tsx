'use client';
import { BATTLE_TRACKS, DIFFICULTIES, type BattleDifficulty, type BattleTrack, type ClientMessage, type RealtimeError, type TableView } from '@voyage/shared';
import { Check, Copy, DoorOpen, WifiOff, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useCallback, useState, type FormEvent } from 'react';
import { Chips } from '@/components/ui/chips';
import { useCountdown, useRealtime } from '@/lib/realtime';

type Send = (message: ClientMessage) => void;
interface Deck {
  id: string;
  title: string;
}

function Host({ ready, decks, send }: { ready: boolean; decks: Deck[]; send: Send }) {
  const t = useTranslations();
  const [source, setSource] = useState('questions');
  const [track, setTrack] = useState<BattleTrack>('VOCABULARY');
  const [difficulty, setDifficulty] = useState<BattleDifficulty>('EASY');
  return (
    <section className="card space-y-5">
      <label className="grid max-w-md gap-1 font-medium">
        {t('games.source')}
        <select className="field" value={source} onChange={(event) => setSource(event.target.value)}>
          <option value="questions">{t('games.sourceQuestions')}</option>
          {decks.map((deck) => (
            <option key={deck.id} value={deck.id}>
              {t('games.sourceDeck', { title: deck.title })}
            </option>
          ))}
        </select>
      </label>
      {source === 'questions' && (
        <>
          <Chips
            label={t('battle.trackLabel')}
            value={track}
            onChange={setTrack}
            options={BATTLE_TRACKS.map((value) => ({ value, label: t(`battle.track.${value}`) }))}
          />
          <Chips
            label={t('battle.levelLabel')}
            value={difficulty}
            onChange={setDifficulty}
            options={DIFFICULTIES.map((value) => ({ value, label: t(`battle.level.${value}`) }))}
          />
        </>
      )}
      <button
        type="button"
        className="btn btn-primary min-h-14"
        disabled={!ready}
        onClick={() => send({ t: 'table.create', track, difficulty, ...(source !== 'questions' && { deckId: source }) })}
      >
        <DoorOpen className="size-5" aria-hidden="true" />
        {t('games.openRoom')}
      </button>
    </section>
  );
}

function Join({ ready, send }: { ready: boolean; send: Send }) {
  const t = useTranslations('games');
  const join = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    send({ t: 'table.join', code: String(new FormData(event.currentTarget).get('code')).trim().toUpperCase() });
  };
  return (
    <form onSubmit={join} className="card flex flex-wrap items-end gap-3">
      <label className="grid gap-1 font-medium">
        {t('codeLabel')}
        <input
          name="code"
          required
          minLength={5}
          maxLength={5}
          autoComplete="off"
          autoCapitalize="characters"
          className="field w-44 font-mono text-2xl uppercase"
        />
      </label>
      <button type="submit" className="btn btn-primary min-h-12" disabled={!ready}>
        {t('joinRoom')}
      </button>
    </form>
  );
}

function Lobby({ view, me, send }: { view: TableView; me: string; send: Send }) {
  const t = useTranslations('games');
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    await navigator.clipboard.writeText(`${window.location.origin}/games/live-quiz?join=${view.code}`);
    setCopied(true);
  };
  return (
    <section className="card space-y-4">
      <h2 className="text-xl font-bold">{t('roomOf', { name: view.hostName })}</h2>
      <p>
        {t('codeLabel')}: <span className="font-mono text-4xl font-bold">{view.code}</span>
      </p>
      <div className="flex flex-wrap gap-3">
        <button type="button" className="btn btn-secondary" onClick={() => void copy()}>
          <Copy className="size-5" aria-hidden="true" />
          {t(copied ? 'copied' : 'copyLink')}
        </button>
        {view.hostId === me && (
          <button type="button" className="btn btn-primary" disabled={!view.players.length} onClick={() => send({ t: 'table.start' })}>
            {t('start')}
          </button>
        )}
      </div>
      <p role="status" className="text-muted">
        {t('joined', { count: view.players.length, max: view.max })}
      </p>
      <ul aria-label={t('players')} className="flex flex-wrap gap-2">
        {view.players.map((player) => (
          <li key={player.id} className="bg-surface-2 rounded-control flex min-h-11 items-center gap-2 px-4 font-medium">
            {player.name}
            {!player.online && <WifiOff className="size-4" role="img" aria-label={t('offline')} />}
          </li>
        ))}
      </ul>
    </section>
  );
}

function Clock({ leftMs, stamp }: { leftMs: number; stamp: number }) {
  const t = useTranslations('games');
  const left = Math.ceil(useCountdown(leftMs, stamp) / 1000);
  return <p className={`font-bold tabular-nums ${left <= 5 ? 'text-danger' : ''}`}>{t('timeLeft', { count: left })}</p>;
}

function Play({ view, me, send }: { view: TableView; me: string; send: Send }) {
  const t = useTranslations('games');
  const state = view.state!;
  const host = view.hostId === me;
  const open = state.phase === 'QUESTION';
  const nameOf = (id: string) => view.players.find((player) => player.id === id)?.name ?? '';
  const won = view.winners ?? [];
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
      {view.phase === 'PLAY' ? (
        <section className="card space-y-4">
          <p className="font-bold tabular-nums">{t('question', { number: state.index + 1, total: state.total })}</p>
          <h2 className="text-xl font-bold break-words sm:text-2xl" lang="en">
            {state.prompt}
          </h2>
          <ol className="grid gap-3 sm:grid-cols-2">
            {state.options.map((option, index) => {
              const [right, mine] = [state.answer === index, state.chosen === index];
              const tone = right
                ? 'bg-success text-bg border-success'
                : mine && state.answer !== null
                  ? 'bg-danger text-bg border-danger'
                  : mine
                    ? 'bg-primary text-primary-contrast border-primary'
                    : 'bg-surface-2 border-border-strong';
              return (
                <li key={index}>
                  <button
                    type="button"
                    aria-pressed={mine}
                    disabled={host || !open || state.chosen !== null}
                    onClick={() => send({ t: 'table.act', action: String(index) as '0' })}
                    className={`rounded-control flex min-h-14 w-full items-center gap-3 border px-4 py-2 text-left font-semibold ${tone}`}
                  >
                    <span className="min-w-0 flex-1 break-words">{option}</span>
                    {right && <Check className="size-5 shrink-0" role="img" aria-label={t('rightAnswer')} />}
                    {mine && state.answer !== null && !right && <X className="size-5 shrink-0" role="img" aria-label={t('wrongAnswer')} />}
                  </button>
                </li>
              );
            })}
          </ol>
          <p role="status" className="min-h-6 font-medium">
            {host
              ? t('answeredCount', { count: state.answered, total: view.players.length })
              : !open
                ? t('points', { count: state.points })
                : state.chosen !== null
                  ? t('waitOthers')
                  : ''}
          </p>
          {host && (
            <button type="button" className="btn btn-primary" onClick={() => send({ t: 'table.act', action: 'next' })}>
              {t(open ? 'showAnswer' : state.index + 1 === state.total ? 'finish' : 'nextQuestion')}
            </button>
          )}
        </section>
      ) : (
        <section className="card text-center" role="status">
          <h2 className="text-3xl font-bold">
            {won.includes(me) ? t('youWon') : won.length ? t('winners', { names: won.map(nameOf).join(', ') }) : t('finished')}
          </h2>
        </section>
      )}
      <section className="card space-y-3">
        <h2 className="text-lg font-bold">{t('scores')}</h2>
        <ol className="space-y-1">
          {state.scores.map((row, index) => (
            <li
              key={row.id}
              className={`rounded-control flex min-h-11 items-center gap-3 px-3 ${row.id === me ? 'bg-primary text-primary-contrast font-bold' : ''}`}
            >
              <span className="w-6 text-right tabular-nums">{index + 1}</span>
              <span className="min-w-0 flex-1 truncate">{row.id === me ? t('you') : nameOf(row.id)}</span>
              <span className="tabular-nums">{row.score}</span>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}

/** A teacher opens a room, the class joins with a code. Questions, time and points stay on the server. */
export function LiveQuiz({ url, me, host, join, decks }: { url: string; me: string; host: boolean; join: string | null; decks: Deck[] }) {
  const t = useTranslations('games');
  const router = useRouter();
  const [table, setTable] = useState<{ view: TableView; stamp: number } | null>(null);
  const [note, setNote] = useState<RealtimeError | 'closed' | null>(null);
  const [joining, setJoining] = useState(join);
  const [leaving, setLeaving] = useState(false);
  const { state, send, retry } = useRealtime(url, (message, reply) => {
    if (message.t === 'hello' && joining) {
      reply({ t: 'table.join', code: joining });
      setJoining(null);
      router.replace('/games/live-quiz', { scroll: false });
    } else if (message.t === 'table') {
      if (message.table) setNote(null);
      else {
        setLeaving(false);
        if (message.closed) setNote('closed');
      }
      setTable(message.table && { view: message.table, stamp: performance.now() });
    } else if (message.t === 'error') setNote(message.code);
  });
  const act = useCallback<Send>(
    (message) => {
      setNote(null);
      send(message);
    },
    [send],
  );
  const view = table?.view;
  return (
    <div className="space-y-4">
      {state === 'elsewhere' || state === 'stopped' ? (
        <section className="card space-y-3">
          <p role="alert">{t(state)}</p>
          <button type="button" className="btn btn-primary" onClick={retry}>
            {t('playHere')}
          </button>
        </section>
      ) : (
        state !== 'open' && (
          <p role="status" className="text-warning font-medium">
            {t(state)}
          </p>
        )
      )}
      <p role="status" className="text-danger font-medium empty:hidden">
        {note === 'closed' ? t('roomClosed') : note ? t(`error.${note}`) : ''}
      </p>
      {view && (
        <div className="flex flex-wrap items-center gap-3">
          {view.leftMs !== null && view.phase === 'PLAY' && <Clock leftMs={view.leftMs} stamp={table.stamp} />}
          <div className="ml-auto flex flex-wrap items-center gap-2">
            {leaving && view.phase === 'PLAY' ? (
              <>
                <span className="text-danger text-sm font-medium">{t(view.hostId === me ? 'closeWarning' : 'leaveWarning')}</span>
                <button type="button" className="btn btn-primary" onClick={() => act({ t: 'table.leave' })}>
                  {t('leaveYes')}
                </button>
                <button type="button" className="btn btn-secondary" onClick={() => setLeaving(false)}>
                  {t('stay')}
                </button>
              </>
            ) : (
              <button type="button" className="btn btn-secondary" onClick={() => (view.phase === 'PLAY' ? setLeaving(true) : act({ t: 'table.leave' }))}>
                {t('leave')}
              </button>
            )}
          </div>
        </div>
      )}
      {!view ? (
        host ? (
          <Host ready={state === 'open'} decks={decks} send={act} />
        ) : (
          <Join ready={state === 'open'} send={act} />
        )
      ) : view.phase === 'LOBBY' ? (
        <Lobby view={view} me={me} send={act} />
      ) : (
        <Play view={view} me={me} send={act} />
      )}
    </div>
  );
}
