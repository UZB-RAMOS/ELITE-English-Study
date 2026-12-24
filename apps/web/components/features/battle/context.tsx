'use client';
import type { BattleDifficulty, BattleTrack, BattleView, ClientMessage, RealtimeError, Rival } from '@voyage/shared';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { createContext, lazy, Suspense, use, useCallback, useEffect, useState, type ReactNode } from 'react';
import { Dialog } from '@/components/ui/dialog';
import { useRealtime } from '@/lib/realtime';

/** The match screen is not part of the first load: it arrives as soon as the page is ready, long before a match starts. */
const loadRoom = () => import('./room');
const BattleRoom = lazy(async () => ({ default: (await loadRoom()).BattleRoom }));

interface Subject {
  track: BattleTrack;
  difficulty: BattleDifficulty;
}
interface Lobby {
  online: number;
  today: number;
  looking: Rival[];
  lookingUntil: number | null;
}
interface Value {
  me: string;
  ready: boolean;
  lobby: Lobby | null;
  subject: Subject;
  setSubject: (subject: Subject) => void;
  send: (message: ClientMessage) => void;
  queue: { leftMs: number; key: number } | null;
  timedOut: boolean;
}
const Context = createContext<Value | null>(null);
export const useBattle = (): Value => use(Context)!;

interface Props {
  url: string;
  me: string;
  slots: (string | null)[];
  join: string | null;
  children: ReactNode;
}
/** Holds the connection for every Battle tab. While the student sits in a room, the room replaces the tabs. */
export function BattleProvider({ url, me, slots, join, children }: Props) {
  const t = useTranslations('battle');
  const router = useRouter();
  const [room, setRoom] = useState<{ view: BattleView; key: number } | null>(null);
  const [lobby, setLobby] = useState<Lobby | null>(null);
  const [queue, setQueue] = useState<Value['queue']>(null);
  const [timedOut, setTimedOut] = useState(false);
  const [note, setNote] = useState<{ error?: RealtimeError; declined?: string } | null>(null);
  const [invitation, setInvitation] = useState<({ code: string; name: string } & Subject) | null>(null);
  const [emotes, setEmotes] = useState<Record<string, { key: string; at: number }>>({});
  const [subject, setSubject] = useState<Subject>({ track: 'VOCABULARY', difficulty: 'EASY' });
  const [joining, setJoining] = useState(join);
  useEffect(() => {
    void loadRoom().catch(() => undefined);
  }, []);

  const { state, send, retry } = useRealtime(url, (message, reply) => {
    switch (message.t) {
      case 'hello':
        if (joining) {
          reply({ t: 'battle.join', code: joining });
          setJoining(null);
          router.replace('/battle', { scroll: false });
        }
        return;
      case 'lobby':
        return setLobby(message);
      case 'battle':
        if (message.room) {
          setQueue(null);
          setTimedOut(false);
          setNote(null);
          setInvitation(null);
        }
        if (message.room?.phase === 'DONE' && room?.view.phase !== 'DONE') router.refresh();
        return setRoom(message.room && { view: message.room, key: performance.now() });
      case 'battle.queue':
        setTimedOut(message.timedOut);
        return setQueue(message.leftMs === null ? null : { leftMs: message.leftMs, key: performance.now() });
      case 'battle.emote':
        return setEmotes((now) => ({ ...now, [message.userId]: { key: message.key, at: performance.now() } }));
      case 'battle.invited':
        return setInvitation(message);
      case 'battle.declined':
        return setNote({ declined: message.name });
      case 'error':
        return setNote({ error: message.code });
    }
  });
  const act = useCallback(
    (message: ClientMessage) => {
      setNote(null);
      setTimedOut(false);
      send(message);
    },
    [send],
  );

  const status =
    state === 'elsewhere' || state === 'stopped' ? (
      <section className="card space-y-3">
        <p role="alert">{t(state)}</p>
        <button type="button" className="btn btn-primary" onClick={retry}>
          {t('playHere')}
        </button>
      </section>
    ) : state !== 'open' ? (
      <p role="status" className="text-warning font-medium">
        {t(state)}
      </p>
    ) : null;
  return (
    <Context value={{ me, ready: state === 'open', lobby, subject, setSubject, send: act, queue, timedOut }}>
      {status}
      <p role="status" className="text-danger font-medium empty:hidden">
        {note?.error ? t(`error.${note.error}`) : note?.declined ? t('declined', { name: note.declined }) : ''}
      </p>
      {room ? (
        <Suspense>
          <BattleRoom view={room.view} stamp={room.key} me={me} slots={slots} emotes={emotes} send={act} />
        </Suspense>
      ) : (
        children
      )}
      <Dialog
        title={t('invited', { name: invitation?.name ?? '' })}
        description={invitation ? `${t(`track.${invitation.track}`)}, ${t(`level.${invitation.difficulty}`)}` : undefined}
        open={invitation !== null && !room}
        onOpenChange={(open) => {
          if (!open && invitation) {
            send({ t: 'battle.decline', code: invitation.code });
            setInvitation(null);
          }
        }}
      >
        <div className="flex gap-3">
          <button
            type="button"
            className="btn btn-primary flex-1"
            onClick={() => {
              act({ t: 'battle.join', code: invitation!.code });
              setInvitation(null);
            }}
          >
            {t('accept')}
          </button>
          <button
            type="button"
            className="btn btn-secondary flex-1"
            onClick={() => {
              send({ t: 'battle.decline', code: invitation!.code });
              setInvitation(null);
            }}
          >
            {t('refuse')}
          </button>
        </div>
      </Dialog>
    </Context>
  );
}
