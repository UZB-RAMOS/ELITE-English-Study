'use client';
import { COURSE_LESSONS, WORD_SECONDS } from '@voyage/shared';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Chips } from '@/components/ui/chips';
import { KeyboardMap } from './keyboard-map';
import { LiveRace } from './live-race';
import { TypingSession, type Ghost } from './typing-session';

const LEVELS = ['A1', 'A2', 'B1'] as const;
const TOPICS = ['friends', 'cafe', 'school'] as const;
const levelOptions = LEVELS.map((value) => ({ value, label: value }));

export function WordsMode() {
  const t = useTranslations('typing');
  const [seconds, setSeconds] = useState<number>(30);
  const [key, setKey] = useState<(typeof LEVELS)[number]>('A1');
  const [speed, setSpeed] = useState(true);
  return (
    <TypingSession
      key={`${seconds}${key}`}
      request={{ mode: 'WORDS', seconds, key }}
      rules={{ words: true }}
      speedometer={speed}
      enterStarts
      start={t('start')}
    >
      <div className="flex flex-wrap gap-x-8 gap-y-4">
        <Chips label={t('wordLevel')} options={levelOptions} value={key} onChange={setKey} />
        <Chips
          label={t('time')}
          options={WORD_SECONDS.map((value) => ({ value, label: t('seconds', { count: value }) }))}
          value={seconds}
          onChange={setSeconds}
        />
      </div>
      <label className="flex min-h-11 items-center gap-3 font-medium">
        <input type="checkbox" checked={speed} onChange={(event) => setSpeed(event.target.checked)} className="accent-primary size-5" />
        {t('speedometer')}
      </label>
      <p className="text-muted text-sm">{t('wordsHint')}</p>
    </TypingSession>
  );
}

export function PhrasesMode() {
  const t = useTranslations('typing');
  const [key, setKey] = useState<(typeof TOPICS)[number]>('friends');
  return (
    <TypingSession key={key} request={{ mode: 'PHRASES', key }} enterStarts start={t('start')}>
      <Chips label={t('topic')} options={TOPICS.map((value) => ({ value, label: t(`topicName.${value}`) }))} value={key} onChange={setKey} />
      <p className="text-muted text-sm">{t('phrasesHint')}</p>
    </TypingSession>
  );
}

export function DictationMode() {
  const t = useTranslations('typing');
  const [key, setKey] = useState<(typeof LEVELS)[number]>('A1');
  return (
    <TypingSession key={key} request={{ mode: 'DICTATION', key }} start={t('start')}>
      <Chips label={t('wordLevel')} options={levelOptions} value={key} onChange={setKey} />
      <p className="text-muted text-sm">{t('dictationHint')}</p>
    </TypingSession>
  );
}

export function CourseMode({ done, accuracy, wpm }: { done: string[]; accuracy: number; wpm: number }) {
  const t = useTranslations('typing');
  const lessons = Array.from({ length: COURSE_LESSONS }, (_, index) => (index + 1) as 1);
  const [lesson, setLesson] = useState(() => lessons.find((item) => !done.includes(`lesson-${item}`)) ?? 1);
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5 xl:grid-cols-[18rem_minmax(0,1fr)]">
      <ol className="space-y-2">
        {lessons.map((item) => (
          <li key={item}>
            <button
              type="button"
              aria-pressed={item === lesson}
              onClick={() => setLesson(item)}
              className="bg-surface border-border aria-pressed:border-primary rounded-control flex min-h-12 w-full items-center justify-between gap-3 border-2 px-3 text-left font-medium"
            >
              {item}. {t(`course.${item}`)}
              {done.includes(`lesson-${item}`) && <span className="text-success text-sm">{t('passed')}</span>}
            </button>
          </li>
        ))}
      </ol>
      <div className="space-y-4">
        <TypingSession key={lesson} request={{ mode: 'COURSE', key: `lesson-${lesson}` }} start={t('start')}>
          <h2 className="text-lg font-bold">{t(`course.${lesson}`)}</h2>
          <p className="text-muted">{t('courseGoal', { accuracy, wpm })}</p>
        </TypingSession>
        <KeyboardMap lesson={lesson} />
      </div>
    </div>
  );
}

/** Share of the text a rival has finished after `ms`. */
const ghostShare = (ghost: Ghost, ms: number) => ghost.timeline.findLast(([at]) => at <= ms)?.[1] ?? 0;
const botShare = (wpm: number, ms: number, length: number) => Math.min(1, (wpm * 5 * ms) / 60_000 / length);
/** Average length of the race texts; the bot moves by speed, so a small difference is not visible. */
const RACE_LENGTH = 130;
export function RaceMode({ bots, ghostWpm, url, me }: { bots: number[]; ghostWpm: number | null; url?: string; me: string }) {
  const t = useTranslations('typing');
  const [rival, setRival] = useState(String(bots[0]));
  const ghost = rival === 'ghost';
  const rivals = (
    <Chips
      label={t('rival')}
      value={rival}
      onChange={setRival}
      options={[
        ...bots.map((wpm) => ({ value: String(wpm), label: t('bot', { wpm }) })),
        { value: 'ghost', label: ghostWpm ? t('ghostWith', { wpm: ghostWpm }) : t('ghost'), disabled: !ghostWpm },
        ...(url ? [{ value: 'live', label: t('live') }] : []),
      ]}
    />
  );
  if (rival === 'live' && url)
    return (
      <div className="card space-y-4">
        {rivals}
        <LiveRace url={url} me={me} />
      </div>
    );
  return (
    <TypingSession
      key={rival}
      request={{ mode: 'RACE', ...(ghost && { key: 'ghost' }) }}
      countdown
      start={t('raceStart')}
      track={(progress, ms, run) => (
        <div className="space-y-2">
          {(
            [
              [t('you'), progress, 'bg-primary'],
              [ghost ? t('ghost') : t('bot', { wpm: rival }), ghost ? (run ? ghostShare(run, ms) : 0) : botShare(Number(rival), ms, RACE_LENGTH), 'bg-accent'],
            ] as const
          ).map(([name, share, tone]) => (
            <div key={name} className="space-y-1">
              <p className="flex justify-between text-sm font-medium">
                <span>{name}</span>
                <span className="tabular-nums">{Math.round(share * 100)}%</span>
              </p>
              <div className="bg-surface-2 relative h-6 overflow-hidden rounded-full">
                <div className={`${tone} h-full rounded-full transition-[width] duration-200`} style={{ width: `${Math.max(4, share * 100)}%` }} />
              </div>
            </div>
          ))}
        </div>
      )}
    >
      {rivals}
      {!ghostWpm && <p className="text-muted text-sm">{t('ghostLocked')}</p>}
    </TypingSession>
  );
}
