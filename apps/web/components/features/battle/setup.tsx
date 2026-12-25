'use client';
import { BATTLE_TRACKS, DIFFICULTIES, ROOM_SCOPES, ROOM_SEATS, type RoomScope } from '@voyage/shared';
import { Bot, UsersRound, Search } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState, type FormEvent } from 'react';
import { Chips } from '@/components/ui/chips';
import { Dialog } from '@/components/ui/dialog';
import { Duo } from '@/components/ui/duo';
import { useCountdown } from '@/lib/realtime';
import { useBattle } from './context';

function SubjectChips() {
  const t = useTranslations('battle');
  const { subject, setSubject } = useBattle();
  return (
    <>
      <Chips
        label={t('trackLabel')}
        value={subject.track}
        onChange={(track) => setSubject({ ...subject, track })}
        options={BATTLE_TRACKS.map((value) => ({ value, label: t(`track.${value}`) }))}
      />
      <Chips
        label={t('levelLabel')}
        value={subject.difficulty}
        onChange={(difficulty) => setSubject({ ...subject, difficulty })}
        options={DIFFICULTIES.map((value) => ({ value, label: t(`level.${value}`) }))}
      />
    </>
  );
}

function Searching({ leftMs, stamp }: { leftMs: number; stamp: number }) {
  const t = useTranslations('battle');
  const { send } = useBattle();
  const left = useCountdown(leftMs, stamp);
  return (
    <section className="card space-y-4 text-center">
      <p role="status" className="text-xl font-bold">
        {t('searching')}
      </p>
      <p className="font-display text-primary text-5xl font-extrabold tabular-nums" aria-hidden="true">
        {Math.ceil(left / 1000)}
      </p>
      <button type="button" className="btn btn-secondary" onClick={() => send({ t: 'battle.unqueue' })}>
        {t('cancel')}
      </button>
    </section>
  );
}

export function BattleSetup() {
  const t = useTranslations('battle');
  const { ready, subject, send, queue, timedOut } = useBattle();
  const [branchOnly, setBranchOnly] = useState(false);
  const [seats, setSeats] = useState<(typeof ROOM_SEATS)[number]>(4);
  const [scope, setScope] = useState<RoomScope>('ALL');
  if (queue) return <Searching leftMs={queue.leftMs} stamp={queue.key} />;
  const join = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    send({ t: 'battle.join', code: String(new FormData(event.currentTarget).get('code')).trim().toUpperCase() });
  };
  const practice = () => send({ t: 'battle.bot', ...subject });
  return (
    <section className="card space-y-5">
      {timedOut && (
        <div role="status" className="border-warning rounded-control space-y-2 border p-4">
          <p className="font-semibold">{t('nobody')}</p>
          <button type="button" className="btn btn-primary" onClick={practice}>
            {t('bot')}
          </button>
        </div>
      )}
      <SubjectChips />
      <label className="flex min-h-11 items-center gap-2 font-medium">
        <input type="checkbox" checked={branchOnly} onChange={(event) => setBranchOnly(event.target.checked)} className="accent-primary size-5" />
        {t('branchOnly')}
      </label>
      <div className="grid gap-3 sm:grid-cols-3">
        <button type="button" className="btn btn-primary min-h-14" disabled={!ready} onClick={() => send({ t: 'battle.queue', ...subject, branchOnly })}>
          <Search className="size-5" aria-hidden="true" />
          {t('find')}
        </button>
        <Dialog
          title={t('room')}
          description={t('roomHint')}
          trigger={
            <button type="button" className="btn btn-secondary min-h-14" disabled={!ready}>
              <Duo icon={UsersRound} className="size-6" />
              {t('room')}
            </button>
          }
        >
          <div className="space-y-4">
            <Chips label={t('seats')} value={seats} onChange={setSeats} options={ROOM_SEATS.map((value) => ({ value, label: String(value) }))} />
            <Chips label={t('who')} value={scope} onChange={setScope} options={ROOM_SCOPES.map((value) => ({ value, label: t(`scope.${value}`) }))} />
            <button type="button" className="btn btn-primary w-full" onClick={() => send({ t: 'battle.room', ...subject, seats, scope })}>
              {t('createRoom')}
            </button>
          </div>
        </Dialog>
        <button type="button" className="btn btn-secondary min-h-14" disabled={!ready} onClick={practice}>
          <Duo icon={Bot} className="size-6" />
          {t('bot')}
        </button>
      </div>
      <p className="text-muted text-sm">{t('botNote')}</p>
      <form onSubmit={join} className="flex flex-wrap items-end gap-3">
        <label className="grid gap-1 text-sm font-medium">
          <span>{t('codeLabel')}</span>
          <input name="code" required minLength={5} maxLength={5} autoComplete="off" autoCapitalize="characters" className="field w-36 font-mono uppercase" />
        </label>
        <button type="submit" className="btn btn-secondary" disabled={!ready}>
          {t('joinRoom')}
        </button>
      </form>
    </section>
  );
}

export function Counter({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="tile flex flex-col-reverse justify-end gap-3">
      <dt>{label}</dt>
      <dd className="font-display text-4xl leading-none font-bold tabular-nums">{value}</dd>
    </div>
  );
}
/** Live counters of the whole school. */
export function LobbyCounters() {
  const t = useTranslations('battle');
  const { lobby } = useBattle();
  return (
    <>
      {(
        [
          [t('online'), lobby?.online],
          [t('today'), lobby?.today],
        ] as const
      ).map(([label, value]) => (
        <Counter key={label} label={label} value={value ?? '—'} />
      ))}
    </>
  );
}

export function ChallengeButton({ userId, name }: { userId: string; name: string }) {
  const t = useTranslations('battle');
  const { ready, subject, send } = useBattle();
  return (
    <button
      type="button"
      className="btn btn-secondary"
      disabled={!ready}
      aria-label={t('challengeName', { name })}
      onClick={() => send({ t: 'battle.invite', userId, ...subject })}
    >
      {t('challenge')}
    </button>
  );
}
export { SubjectChips };
