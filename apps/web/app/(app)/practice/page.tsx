import { getSections } from '@voyage/db';
import { economyConfig } from '@voyage/shared';
import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { db } from '@/lib/db';
import { sectionNumber, sectionPath } from '@/lib/sections';
import { requireStudent } from '@/lib/session';
import { posterOf, stepPicture } from '@/lib/steps';

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getTranslations('practice'))('title') });

/** The door to the nine sections. The tasks themselves are only inside, each kind on its own page. */
export default async function PracticePage() {
  const user = await requireStudent();
  const [t, names, sections] = await Promise.all([getTranslations('practice'), getTranslations('steps'), getSections(db(), user.id, user.cefr, economyConfig)]);
  return (
    <div className="space-y-3">
      <h1 className="page-title">{t('title')}</h1>
      <p className="max-w-prose pb-2 text-lg">{t('intro')}</p>
      <ul className="grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-2 md:grid-cols-3">
        {sections.map(({ kind, done, total }) => {
          const number = sectionNumber(kind);
          return (
            <li key={kind} className="sm:max-md:last:col-span-2">
              <Link href={sectionPath(kind)} className={`tile group ${posterOf(number)} flex h-full min-h-44 flex-col justify-between gap-6 md:min-h-80`}>
                <span className="block max-w-[65%] space-y-2 sm:max-w-none">
                  <span className="block text-2xl font-bold tracking-[-0.03em] break-words min-[25rem]:text-3xl md:text-2xl xl:text-4xl">
                    {names(`${number}`)}
                  </span>
                  <span className="block">{t(`kindText.${kind}`)}</span>
                </span>
                <Image
                  src={stepPicture(number)}
                  alt=""
                  width={320}
                  height={320}
                  sizes="(min-width: 768px) 14rem, 10rem"
                  className="absolute right-0 bottom-0 -z-10 size-40 object-contain transition-transform duration-500 group-hover:-translate-y-2 lg:size-44 2xl:size-52"
                />
                <span className="block space-y-1">
                  <span className="block text-3xl font-bold tabular-nums">{t('count', { done, total })}</span>
                  <span className="block">{t('doneHere')}</span>
                  <span className="block pt-1 font-semibold">{t('perTask', { coins: economyConfig.practice.rewards[kind].coin })}</span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
