import { ACHIEVEMENTS, BRAND, economyConfig, formatLongDate, formatTime, TRIO_TASKS, titleOf } from '@voyage/shared';
import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import { Bands } from '@/components/landing/bands';
import { DuelTile, type DuelQuestion } from '@/components/landing/duel-tile';
import { FlipTile } from '@/components/landing/flip-tile';
import { Formats } from '@/components/landing/formats';
import { Greeting } from '@/components/landing/greeting';
import { LevelCheck } from '@/components/landing/level-check';
import { Taster } from '@/components/landing/taster';
import { TypeTile } from '@/components/landing/type-tile';
import { Cues } from '@/components/motion/cues';
import { from, Words } from '@/components/motion/enter';
import { PublicFrame } from '@/components/shell/public-frame';
import { ModelView } from '@/components/three/model';
import { ContactLink } from '@/components/ui/contact-link';
import { db } from '@/lib/db';
import { features } from '@/lib/features';
import { mediaUrl } from '@/lib/media';
import { publicPage } from '@/lib/seo';
import { currentUser, homeOf } from '@/lib/session';
import { stepPicture } from '@/lib/steps';

export const generateMetadata = async (): Promise<Metadata> => {
  const t = await getTranslations('landing');
  return publicPage({ path: '/', title: t('title'), description: t('description'), image: 'home' });
};
const [SHORT, LINE] = [14, 36];
/** What people really say in a lesson. English in every language of the page. */
const PHRASES = ['How are you?', 'Nice to meet you', 'See you soon', 'Good idea!', 'Well done!', 'Let’s start', 'Any questions?', 'I agree'];

/** Easy words of the general decks. Short ones only, because the tiles set them large. */
const pickWords = async (locale: string) => {
  const rows = await db().word.findMany({
    where: { active: true, level: 'A1', deck: { active: true, track: 'GENERAL' } },
    orderBy: [{ deckId: 'asc' }, { order: 'asc' }],
    take: 60,
  });
  return rows
    .map((row) => ({
      lemma: row.lemma,
      ipa: row.ipa,
      meaning: locale === 'ru' ? row.meaningRu : row.meaningUz,
      example: row.example,
      audio: mediaUrl(row.audioKey),
    }))
    .filter((word) => word.meaning.length <= SHORT && word.lemma.length <= 9);
};
/** Four meanings, the right one at a different place in every question. */
const questionsFrom = (words: { lemma: string; meaning: string }[]): DuelQuestion[] =>
  words.slice(0, 6).map((word, index) => {
    const others = words.filter((item) => item.meaning !== word.meaning);
    const right = (index * 3 + 1) % 4;
    const options = [1, 4, 6].map((step) => others[(index * 2 + step) % others.length]!.meaning);
    return { word: word.lemma, right, options: options.toSpliced(right, 0, word.meaning) };
  });

export default async function LandingPage() {
  const user = await currentUser();
  if (user) redirect(homeOf(user.role));
  const locale = await getLocale();
  const [t, steps, trio, nav, typing, flags, words, events] = await Promise.all([
    getTranslations('landing'),
    getTranslations('steps'),
    getTranslations('trio'),
    getTranslations('nav'),
    getTranslations('typing'),
    features(),
    pickWords(locale),
    db().event.findMany({ where: { startsAt: { gt: new Date() } }, orderBy: { startsAt: 'asc' }, take: 3, include: { branch: { select: { name: true } } } }),
  ]);
  const { srs, recordings, trio: reward, placement } = economyConfig;
  const lines = words.map((word) => word.example).filter((line) => line.length <= LINE);
  const duel = words.slice(5);
  const heading = 'display-2 px-2 pt-10 pb-3 sm:px-4 sm:pt-16 sm:pb-5';
  return (
    <PublicFrame wide>
      <Cues />
      {/* Phone: one column with the model on top. Tablet: a centred poster and two tiles under it. Laptop: text beside the model. Large screen: the two tiles stand in a third column. */}
      <section data-cue-load className="bento md:max-2xl:grid-cols-2 2xl:grid-cols-[minmax(0,1fr)_25rem]">
        <div className="md:max-2xl:col-span-2 2xl:row-span-2">
          <div className="tile poster-ink h-full">
            <div className="flex flex-col gap-5 md:max-lg:items-center md:max-lg:text-center lg:grid lg:min-h-[clamp(34rem,calc(100svh-13rem),44rem)] lg:grid-cols-2 lg:gap-10 2xl:grid-cols-[minmax(0,1.12fr)_minmax(0,1fr)] 2xl:gap-6 2xl:min-h-[clamp(40rem,calc(100svh-10rem),58rem)]">
              <div className="flex flex-col gap-5 max-md:order-2 md:max-lg:items-center lg:justify-between lg:gap-8">
                <h1 className="display-hero">
                  <Words text={t('title')} />
                </h1>
                <div className="flex flex-col gap-5 md:max-lg:items-center">
                  <p className="max-w-md text-lg leading-snug font-medium text-pretty sm:text-xl">{t('description')}</p>
                  <div className="flex flex-wrap gap-3">
                    <a href="#try" className="btn btn-sun min-h-14 px-7 text-lg max-md:w-full">
                      {t('start')}
                    </a>
                    <ContactLink draft={t('draft')} className="btn btn-secondary min-h-14 px-6 text-lg max-md:hidden">
                      {t('telegram')}
                    </ContactLink>
                  </div>
                </div>
              </div>
              <Greeting className="md:max-lg:w-full" />
            </div>
          </div>
        </div>
        <div className="enter max-md:hidden" style={from('right', 2)}>
          <a href="#level" className="tile poster-gold group flex h-full min-h-56 flex-col justify-between gap-4">
            <span className="max-w-[60%] text-3xl font-bold tracking-[-0.04em] text-balance 2xl:max-w-none 2xl:text-4xl">{t('level.title')}</span>
            <Image
              src="/brand/stairs.webp"
              alt=""
              width={640}
              height={640}
              sizes="(min-width: 1536px) 22rem, 30vw"
              className="absolute right-0 bottom-0 -z-10 h-full w-1/2 object-contain object-right-bottom transition-transform duration-500 group-hover:-translate-y-2 md:max-lg:w-2/5 2xl:h-auto 2xl:w-full"
            />
            <span className="btn btn-poster self-start">{t('level.start')}</span>
          </a>
        </div>
        <div className="enter max-md:hidden" style={from('right', 4)}>
          <div className="tile poster-cream flex h-full min-h-56 flex-col justify-between gap-4">
            <Image
              src={stepPicture(8)}
              alt=""
              width={640}
              height={640}
              sizes="(min-width: 1536px) 22rem, 30vw"
              className="absolute right-0 bottom-0 -z-10 h-full w-2/5 object-contain object-right-bottom 2xl:bottom-8 2xl:h-auto 2xl:w-4/5"
            />
            <p className="max-w-[60%] 2xl:max-w-none text-3xl font-bold tracking-[-0.04em] text-balance 2xl:text-4xl">{t('telegramText')}</p>
            <ContactLink draft={t('draft')} className="btn btn-poster max-w-full self-start">
              <span className="truncate">@{BRAND.telegram}</span>
            </ContactLink>
          </div>
        </div>
      </section>

      <Bands rows={[PHRASES, words.slice(0, 14).map((word) => word.lemma)]} />

      <section id="try" aria-labelledby="try-title" className="scroll-mt-3">
        <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-3 px-2 pb-5 sm:px-4 sm:pb-7">
          <h2 id="try-title" data-cue className="display-2 max-w-[13em]">
            <Words text={t('lesson.title')} />
          </h2>
          <p className="text-muted max-w-sm text-lg">{t('lesson.text')}</p>
        </div>
        <Taster />
      </section>

      <section aria-labelledby="formats-title">
        <h2 id="formats-title" data-cue className={heading}>
          <Words text={t('formats.title')} />
        </h2>
        <Formats />
      </section>

      <section id="level" aria-labelledby="level-title" className="scroll-mt-3">
        <div className="flex flex-wrap items-end justify-between gap-x-10 px-2 sm:px-4">
          <h2 id="level-title" data-cue className={`${heading} px-0! max-md:pb-2`}>
            <Words text={t('level.title')} />
          </h2>
          <p className="text-muted max-w-sm pb-4 text-lg sm:pb-6">{t('level.text')}</p>
        </div>
        <LevelCheck count={placement.questions} />
      </section>

      <section aria-labelledby="play-title">
        <h2 id="play-title" data-cue className={heading}>
          <Words text={t('playTitle')} />
        </h2>
        <div className="bento md:grid-cols-6 lg:grid-cols-12">
          {words.length > 0 && (
            <div data-cue className="md:col-span-6 lg:col-span-5">
              <div className="enter h-full" style={from('left')}>
                <FlipTile
                  words={words.slice(0, 5)}
                  text={{ title: t('words'), about: t('wordsText', { count: srs.dailyCap }), show: t('show'), next: t('nextWord'), listen: t('listen') }}
                />
              </div>
            </div>
          )}
          {lines.length > 0 && (
            <div data-cue className="md:col-span-6 lg:col-span-7">
              <div className="enter h-full" style={from('right')}>
                <TypeTile
                  lines={lines}
                  text={{
                    title: nav('typing'),
                    about: t('typeText'),
                    field: t('typeField'),
                    speed: t('speed'),
                    accuracy: t('accuracy'),
                    again: t('again'),
                    wpm: typing('wpm', { wpm: '{wpm}' }),
                  }}
                />
              </div>
            </div>
          )}
          {duel.length > 6 && (
            <div data-cue className="md:col-span-3 lg:col-span-4">
              <div className="enter h-full" style={from('left')}>
                <DuelTile
                  questions={questionsFrom(duel)}
                  text={{
                    title: nav('battle'),
                    about: t('duelText'),
                    ask: t('duelAsk'),
                    correct: t('duelRight'),
                    wrong: t('duelWrong'),
                    next: t('duelNext'),
                  }}
                />
              </div>
            </div>
          )}
          <div data-cue className="md:col-span-3">
            <div className="enter h-full" style={from('bottom')}>
              <div className="tile flex h-full flex-col justify-between gap-6">
                <h3 className="text-2xl font-bold">{trio('title')}</h3>
                <ol className="divide-border divide-y">
                  {TRIO_TASKS.map((task) => (
                    <li key={task} className="flex items-baseline justify-between gap-3 py-3">
                      <span className="font-medium">{trio(`task.${task}.title`)}</span>
                      <span className="shrink-0 font-bold tabular-nums">{trio('reward', { count: reward.perTask })}</span>
                    </li>
                  ))}
                </ol>
                <p className="text-muted">{trio('rules', { one: reward.perTask, bonus: reward.bonusAll })}</p>
              </div>
            </div>
          </div>
          <div data-cue className="md:col-span-6 lg:col-span-5">
            <div className="enter h-full" style={from('right')}>
              <div className="tile flex h-full flex-col justify-between gap-6">
                <div>
                  <h3 className="text-3xl font-bold tracking-[-0.04em]">{t('badges', { count: ACHIEVEMENTS.length })}</h3>
                  <p className="text-muted mt-2">{t('badgesText')}</p>
                </div>
                <ul className="grid grid-cols-4 gap-2 md:max-lg:grid-cols-8 sm:gap-3">
                  {ACHIEVEMENTS.slice(0, 8).map(({ key }) => (
                    <li key={key}>
                      <Image
                        src={`/badges/badge-${key}.webp`}
                        alt=""
                        width={160}
                        height={160}
                        loading="lazy"
                        sizes="(min-width: 1024px) 9vw, 22vw"
                        className="w-full"
                      />
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="bento md:grid-cols-2 lg:grid-cols-12">
        <section aria-labelledby="parents" data-cue className={flags.events && events.length > 0 ? 'lg:col-span-7' : 'md:col-span-2 lg:col-span-12'}>
          <div className="enter h-full" style={from('left')}>
            <div className="tile poster-umber flex h-full flex-col justify-between gap-8 lg:p-9">
              <div>
                <p className="text-lg font-medium">{t('parentsFor')}</p>
                <h2 id="parents" className="mt-1 max-w-xl text-4xl font-bold tracking-[-0.045em] lg:text-6xl">
                  {t('parents')}
                </h2>
              </div>
              <ul className="border-on-tile grid gap-x-6 border-t-2 lg:grid-cols-3">
                {[t('parentsChat'), t('parentsName'), t('parentsVoice', { days: recordings.keepDays })].map((fact) => (
                  <li key={fact} className="pt-4 text-lg leading-snug font-medium">
                    {fact}
                  </li>
                ))}
              </ul>
              <Link href="/privacy" className="btn btn-poster self-start">
                {t('privacy')}
              </Link>
            </div>
          </div>
        </section>
        {flags.events && events.length > 0 && (
          <section aria-labelledby="events" data-cue className="lg:col-span-5">
            <div className="enter h-full" style={from('right')}>
              <div className="tile flex h-full flex-col justify-between gap-6 lg:p-9">
                <h2 id="events" className="text-4xl font-bold tracking-[-0.045em]">
                  {t('events')}
                </h2>
                <ul className="divide-border divide-y">
                  {events.map((event) => (
                    <li key={event.id} className="py-4">
                      <h3 className="text-xl font-bold">{titleOf(event, locale)}</h3>
                      <p className="text-muted">
                        {formatLongDate(event.startsAt, locale)}, {formatTime(event.startsAt)}
                        {event.branch && `, ${event.branch.name}`}
                      </p>
                    </li>
                  ))}
                </ul>
                <Link href="/events" className="btn btn-secondary self-start">
                  {t('allEvents')}
                </Link>
              </div>
            </div>
          </section>
        )}
      </div>

      <section aria-labelledby="last" data-cue>
        <div className="tile poster-gold flex min-h-[34rem] flex-col justify-between gap-8 sm:min-h-[36rem] lg:p-9">
          <ModelView
            scene="lesson"
            index={10}
            label={t('model', { name: steps('10') })}
            picture={stepPicture(10)}
            zoom={1.04}
            className="absolute! right-0 bottom-16 -z-10 h-3/5 w-full md:bottom-0 md:h-full md:w-2/3"
          />
          <h2 id="last" className="display-2 pointer-events-none max-w-[8em]">
            <Words text={t('lastTitle')} />
          </h2>
          <div className="flex flex-wrap gap-3">
            <ContactLink draft={t('draft')} className="btn btn-poster min-h-14 px-7 text-lg max-sm:w-full">
              {t('telegram')}
            </ContactLink>
            <Link href="/login" className="btn btn-secondary min-h-14 px-7 text-lg max-md:hidden">
              {t('signIn')}
            </Link>
          </div>
        </div>
      </section>
    </PublicFrame>
  );
}
