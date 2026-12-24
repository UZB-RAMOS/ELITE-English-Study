import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { AdminPage } from '@/components/admin/shell';
import { tablesFor } from '@/lib/admin/menu';
import type { ResourceKey } from '@/lib/admin/resources';
import { requireUser, STAFF } from '@/lib/session';

const SHELVES: { key: 'learning' | 'games' | 'campus' | 'school'; tables: ResourceKey[] }[] = [
  {
    key: 'learning',
    tables: ['courses', 'modules', 'lessons', 'elements', 'quizzes', 'questions', 'assignments', 'decks', 'words', 'practiceTasks', 'placementQuestions'],
  },
  { key: 'games', tables: ['battleQuestions', 'typingTexts', 'emotes'] },
  { key: 'campus', tables: ['events', 'clubs', 'contests', 'contestTopics'] },
  { key: 'school', tables: ['groups', 'branches', 'products', 'contentBlocks'] },
];
/** Every table that can be filled by hand, on four shelves. */
export default async function DataPage() {
  const [user, t] = [await requireUser(...STAFF), await getTranslations('admin')];
  const mine = tablesFor(user);
  return (
    <AdminPage title={t('screen.data')}>
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-3 md:grid-cols-2">
        {SHELVES.map(({ key, tables }) => {
          const shown = tables.filter((table) => mine.includes(table));
          return (
            shown.length > 0 && (
              <section key={key} className={`tile space-y-3 ${key === 'learning' ? 'md:row-span-3' : ''}`}>
                <h2 className="text-xl font-bold">{t(`tables.${key}`)}</h2>
                <ul className="grid grid-cols-[minmax(0,1fr)] gap-2 sm:grid-cols-2">
                  {shown.map((table) => (
                    <li key={table}>
                      <Link
                        href={`/admin/data/${table}`}
                        className="bg-surface-2 hover:bg-primary hover:text-primary-contrast rounded-control flex h-full min-h-12 items-center px-3 py-2 font-medium"
                      >
                        {t(`resource.${table}`)}
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            )
          );
        })}
      </div>
    </AdminPage>
  );
}
