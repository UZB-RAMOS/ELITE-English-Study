import { getLevelStatus } from '@voyage/db';
import { economyConfig, formatNumber } from '@voyage/shared';
import { Check, Lock } from 'lucide-react';
import Image from 'next/image';
import { getTranslations } from 'next-intl/server';
import { ActionButton } from '@/components/features/action-button';
import { ModelView } from '@/components/three/model';
import { db } from '@/lib/db';
import { STEP_NUMBERS, type StepNumber, stepPicture, posterOf } from '@/lib/steps';

/** Two cells of the home bento: the step the student is on, as a model, and the strip of all ten steps. */
export async function StepMap({ userId }: { userId: string }) {
  const [t, steps, landing, status] = await Promise.all([
    getTranslations('home'),
    getTranslations('steps'),
    getTranslations('landing'),
    getLevelStatus(db(), userId, economyConfig),
  ]);
  const here = status.level as StepNumber;
  const next = (here + 1) as StepNumber;
  const { levels } = economyConfig;
  const name = (number: StepNumber) => steps(`${number}`);
  return (
    <>
      <section
        aria-labelledby="map-title"
        className={`tile ${posterOf(here)} flex min-h-[31rem] flex-col justify-between gap-4 md:col-span-6 md:max-lg:min-h-[23rem] lg:col-span-7 lg:row-span-2 lg:p-9 2xl:col-span-6`}
      >
        <div className="pointer-events-none">
          <p className="font-medium">
            {t('here')}, {t('stepOf', { number: here })}
          </p>
          <h2 id="map-title" className="display-2 mt-1">
            {name(here)}
          </h2>
        </div>
        <ModelView
          scene="lesson"
          index={here}
          label={landing('model', { name: name(here) })}
          picture={stepPicture(here)}
          zoom={1.1}
          className="relative -mx-5 h-72 sm:absolute! sm:top-20 sm:right-0 sm:bottom-0 sm:-z-10 sm:mx-0 sm:h-auto sm:w-[62%]"
        />
        <div className="max-w-64 space-y-3 max-sm:max-w-none">
          <p className="text-6xl font-bold tracking-[-0.055em] tabular-nums">{status.percent}%</p>
          <div className="bg-tile-deep h-3 overflow-hidden rounded-full" aria-hidden="true">
            <div className="bg-on-tile h-full rounded-full" style={{ width: `${status.percent}%` }} />
          </div>
          <p className="font-medium">{status.last ? t('lastStep') : t('toNext', { step: name(next), xp: formatNumber(status.missing) })}</p>
          {!status.last && levels.allowCoinLevelSkip && (
            <ActionButton
              label={t('skip', { price: levels.skipPrice })}
              path="/api/me/level"
              body={{ target: next }}
              done={t('skipped')}
              confirm={{ title: t('skipTitle', { step: name(next) }), text: t('skipText', { price: levels.skipPrice }) }}
            />
          )}
        </div>
      </section>
      <ol
        aria-label={t('map')}
        className="flex gap-3 max-md:-mx-3 max-md:snap-x max-md:overflow-x-auto max-md:px-3 md:col-span-6 md:grid md:grid-cols-5 lg:col-span-12 lg:grid-cols-10"
      >
        {STEP_NUMBERS.map((number) => {
          const open = number <= here;
          const label =
            number === here
              ? `${name(number)}. ${t('here')}`
              : open
                ? t('visited', { step: name(number) })
                : t('needXp', { step: name(number), xp: formatNumber(levels.xp[number - 1]!) });
          return (
            <li key={number} aria-current={number === here ? 'location' : undefined} className="relative w-32 shrink-0 snap-start scroll-ml-3 md:w-auto">
              <span className="sr-only">{label}</span>
              <span aria-hidden="true" className={`tile ${open ? posterOf(number) : ''} flex h-full flex-col justify-between p-3!`}>
                <span className="block text-sm leading-tight">
                  <span className={`block break-words ${number === here ? 'font-bold' : 'font-medium'}`}>{name(number)}</span>
                  {!open && <span className="text-muted block tabular-nums">{formatNumber(levels.xp[number - 1]!)} XP</span>}
                </span>
                <Image
                  src={stepPicture(number)}
                  alt=""
                  width={240}
                  height={240}
                  sizes="128px"
                  loading="lazy"
                  className={`-mx-2 aspect-square w-[calc(100%+1rem)] max-w-none object-contain ${open ? '' : 'opacity-60 grayscale'}`}
                />
                {number !== here && (
                  <span className="bg-tile text-on-tile absolute right-2 bottom-2 grid size-7 place-items-center rounded-full">
                    {open ? <Check className="size-4" /> : <Lock className="text-muted size-3.5" />}
                  </span>
                )}
              </span>
            </li>
          );
        })}
      </ol>
    </>
  );
}
