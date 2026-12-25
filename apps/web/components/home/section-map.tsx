import { getSections, suggestSection } from '@voyage/db';
import { CEFR_NAMES, economyConfig, type Cefr, titleOf } from '@voyage/shared';
import Image from 'next/image';
import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { ModelView } from '@/components/three/model';
import { db } from '@/lib/db';
import { sectionNumber, sectionPath } from '@/lib/sections';
import { posterOf, stepPicture } from '@/lib/steps';

/** Two cells of the home bento: the exercise to do now, with the model of its section, and all the sections. None of them is ever locked. */
export async function SectionMap({ userId, cefr }: { userId: string; cefr: Cefr | null }) {
  const [t, names, landing, locale, sections] = await Promise.all([
    getTranslations('practice'),
    getTranslations('steps'),
    getTranslations('landing'),
    getLocale(),
    getSections(db(), userId, cefr, economyConfig),
  ]);
  const here = suggestSection(sections) ?? sections.at(-1)!;
  const number = sectionNumber(here.kind);
  const name = names(`${number}`);
  const percent = here.total ? Math.round((here.done / here.total) * 100) : 0;
  return (
    <>
      <section
        aria-labelledby="now-title"
        className={`tile ${posterOf(number)} flex min-h-[31rem] flex-col justify-between gap-4 md:col-span-6 md:max-lg:min-h-[23rem] lg:col-span-7 lg:row-span-2 lg:p-9 2xl:col-span-6`}
      >
        <div className="pointer-events-none">
          <h2 id="now-title" className="display-2">
            {name}
          </h2>
          <p className="mt-2 max-w-sm text-lg font-medium">{here.next ? `${titleOf(here.next, locale)}, ${CEFR_NAMES[here.next.level]}` : t('allDone')}</p>
        </div>
        <ModelView
          scene="lesson"
          index={number}
          label={landing('model', { name })}
          picture={stepPicture(number)}
          zoom={1.1}
          className="relative -mx-5 h-72 sm:absolute! sm:top-20 sm:right-0 sm:bottom-0 sm:-z-10 sm:mx-0 sm:h-auto sm:w-[62%]"
        />
        <div className="max-w-64 space-y-3 max-sm:max-w-none">
          <p className="text-6xl font-bold tracking-[-0.055em] tabular-nums">{t('count', { done: here.done, total: here.total })}</p>
          <div className="bg-tile-deep h-3 overflow-hidden rounded-full" aria-hidden="true">
            <div className="bg-on-tile h-full rounded-full" style={{ width: `${percent}%` }} />
          </div>
          <p className="font-medium">{t('doneHere')}</p>
          <Link href={here.next ? `${sectionPath(here.kind)}/${here.next.slug}` : '/practice'} className="btn btn-poster min-h-14 px-7 text-lg max-sm:w-full">
            {here.next ? t('start') : t('all')}
          </Link>
        </div>
      </section>
      <ul aria-label={t('all')} className="grid grid-cols-3 gap-2 sm:gap-3 md:col-span-6 lg:col-span-12 2xl:grid-cols-9">
        {sections.map(({ kind, done, total }) => (
          <li key={kind}>
            <Link
              href={sectionPath(kind)}
              className={`tile group ${posterOf(sectionNumber(kind))} flex h-full flex-col justify-between gap-1 p-2.5! min-[25rem]:p-3! md:max-2xl:flex-row md:max-2xl:items-center md:max-2xl:p-4!`}
            >
              <span className="min-w-0">
                <span className="block text-[clamp(0.7rem,3.55vw,0.875rem)] leading-tight font-bold tracking-[-0.03em] break-words sm:text-lg md:text-base lg:text-lg xl:text-2xl 2xl:text-base min-[110rem]:text-lg">
                  {names(`${sectionNumber(kind)}`)}
                </span>
                <span className="block text-sm tabular-nums max-[22rem]:text-xs">{t('countTasks', { done, total })}</span>
              </span>
              <Image
                src={stepPicture(sectionNumber(kind))}
                alt=""
                width={240}
                height={240}
                sizes="128px"
                loading="lazy"
                className="-mx-1 aspect-square transition-transform duration-500 group-hover:-translate-y-1 w-[calc(100%+0.5rem)] max-w-none object-contain md:max-2xl:mx-0 md:max-2xl:w-16 md:max-2xl:shrink-0 lg:max-2xl:w-20 xl:max-2xl:w-28"
              />
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
