'use client';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Avatar } from '@/components/hero/hero';
import { Chips } from '@/components/ui/chips';
import { useBattle } from './context';
import { ChallengeButton, SubjectChips } from './setup';

export function Rivals({ branches, mine }: { branches: { id: string; name: string }[]; mine: string | null }) {
  const t = useTranslations('battle');
  const { ready, lobby, subject, send } = useBattle();
  const [where, setWhere] = useState('all');
  const on = Boolean(lobby?.lookingUntil);
  const rows = (lobby?.looking ?? []).filter((rival) => (where === 'all' ? true : where === 'group' ? rival.groupmate : rival.branchId === where));
  return (
    <div className="space-y-5">
      <section className="card space-y-4">
        <SubjectChips />
        <button
          type="button"
          role="switch"
          aria-checked={on}
          disabled={!ready}
          onClick={() => send({ t: 'battle.looking', on: !on, ...subject })}
          className="bg-surface-2 rounded-control flex min-h-14 w-full items-center gap-3 px-4 text-left font-semibold"
        >
          <span
            className={`relative h-7 w-12 shrink-0 rounded-full border transition-colors ${on ? 'bg-success border-success' : 'border-border-strong bg-surface'}`}
            aria-hidden="true"
          >
            <span className={`bg-text absolute top-1 size-4.5 rounded-full transition-[left] ${on ? 'left-6' : 'left-1'}`} />
          </span>
          {t('looking')}
        </button>
        <p role="status" className="text-muted text-sm">
          {t(on ? 'lookingOn' : 'lookingOff')}
        </p>
      </section>
      <Chips
        label={t('where')}
        value={where}
        onChange={setWhere}
        options={[
          { value: 'all', label: t('allBranches') },
          ...(mine ? [{ value: mine, label: t('myBranch') }] : []),
          { value: 'group', label: t('myGroup') },
          ...branches.filter((branch) => branch.id !== mine).map((branch) => ({ value: branch.id, label: branch.name })),
        ]}
      />
      {rows.length === 0 ? (
        <section className="card space-y-1 text-center">
          <p className="text-lg font-bold">{t('noRivals')}</p>
          <p className="text-muted">{t('noRivalsHint')}</p>
        </section>
      ) : (
        <ul className="space-y-2">
          {rows.map((rival) => (
            <li key={rival.id} className="card flex flex-wrap items-center gap-3 py-3!">
              {rival.loadout && <Avatar loadout={rival.loadout} />}
              <div className="min-w-0 flex-1 basis-40">
                <p className="truncate font-bold">{rival.name}</p>
                <p className="text-muted text-sm">
                  {t(`track.${rival.track}`)}, {t(`level.${rival.difficulty}`)}
                </p>
              </div>
              <ChallengeButton userId={rival.id} name={rival.name} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
