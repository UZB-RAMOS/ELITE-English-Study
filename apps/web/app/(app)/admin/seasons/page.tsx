import { economyConfig, formatShortDate, titleOf } from '@voyage/shared';
import { getLocale, getTranslations } from 'next-intl/server';
import { PostForm } from '@/components/admin/post-form';
import { AdminPage } from '@/components/admin/shell';
import { db } from '@/lib/db';
import { requireUser } from '@/lib/session';

const local = (date?: Date) => (date ? new Date(date.getTime() + 5 * 3_600_000).toISOString().slice(0, 16) : undefined);

export default async function SeasonsPage() {
  const [, t, locale] = [await requireUser('SUPER_ADMIN'), await getTranslations('admin'), await getLocale()];
  const seasons = await db().season.findMany({ orderBy: { startsAt: 'desc' }, take: 30, include: { _count: { select: { results: true } } } });
  const form = (season?: (typeof seasons)[number]) => (
    <PostForm path={`/api/admin/seasons/${season?.id ?? 'new'}`} submit={t('save')} success={t('saved')} keep={Boolean(season)}>
      <div className="grid gap-3 sm:grid-cols-3">
        {(['Uz', 'Ru', 'En'] as const).map((language) => (
          <label key={language} className="grid gap-1 text-sm font-medium">
            <span>
              {t('field.title')} ({language.toLowerCase()})
            </span>
            <input name={`title${language}`} required maxLength={80} defaultValue={season?.[`title${language}`]} className="field" />
          </label>
        ))}
        <label className="grid gap-1 text-sm font-medium">
          <span>{t('field.startsAt')}</span>
          <input type="datetime-local" name="startsAt" required defaultValue={local(season?.startsAt)} className="field" />
        </label>
        <label className="grid gap-1 text-sm font-medium">
          <span>{t('field.endsAt')}</span>
          <input type="datetime-local" name="endsAt" required defaultValue={local(season?.endsAt)} className="field" />
        </label>
        <label className="grid gap-1 text-sm font-medium">
          <span>{t('field.prizes')}</span>
          <input
            name="prizes"
            required
            pattern="[0-9]+(, ?[0-9]+)*"
            defaultValue={(season?.prizes ?? economyConfig.season.prizes).join(', ')}
            className="field tabular-nums"
          />
        </label>
      </div>
    </PostForm>
  );
  return (
    <AdminPage title={t('screen.seasons')}>
      <p className="text-muted">{t('seasonsText')}</p>
      <details className="card">
        <summary className="min-h-11 cursor-pointer content-center font-bold">{t('newSeason')}</summary>
        <div className="pt-3">{form()}</div>
      </details>
      <ul className="space-y-3">
        {seasons.map((season) => (
          <li key={season.id} className="card space-y-2">
            <h2 className="text-lg font-bold">
              {season.number}. {titleOf(season, locale)}
            </h2>
            <p>
              {formatShortDate(season.startsAt)} – {formatShortDate(season.endsAt)}
            </p>
            {season.closedAt ? (
              <p className="text-success">{t('seasonClosed', { date: formatShortDate(season.closedAt), count: season._count.results })}</p>
            ) : (
              <details>
                <summary className="min-h-11 cursor-pointer content-center font-medium">{t('edit')}</summary>
                {form(season)}
              </details>
            )}
          </li>
        ))}
      </ul>
    </AdminPage>
  );
}
