import { moderationScope } from '@voyage/db';
import { formatShortDate, formatTime } from '@voyage/shared';
import { getTranslations } from 'next-intl/server';
import { AdminPage } from '@/components/admin/shell';
import { ActionButton } from '@/components/features/action-button';
import { Empty } from '@/components/ui/empty';
import { db } from '@/lib/db';
import { requireUser, STAFF } from '@/lib/session';
import { fileUrl } from '@/lib/storage';

const author = { select: { surname: true, name: true } } as const;
export default async function ModerationPage() {
  const [user, t] = [await requireUser(...STAFF), await getTranslations()];
  const boss = user.role === 'SUPER_ADMIN';
  const waiting = { where: { state: 'PENDING' as const, user: moderationScope(user) }, orderBy: { createdAt: 'asc' as const }, take: 50 };
  const [bugs, posts, comments] = await Promise.all([
    boss ? db().bugReport.findMany({ where: { state: 'OPEN' }, orderBy: { createdAt: 'asc' }, take: 50, include: { user: author } }) : [],
    db().post.findMany({ ...waiting, include: { user: author, media: { orderBy: { order: 'asc' } } } }),
    db().comment.findMany({ ...waiting, include: { user: author } }),
  ]);
  const items = [
    ...posts.map((post) => ({ type: 'POST' as const, ...post })),
    ...comments.map((comment) => ({ type: 'COMMENT' as const, title: '', link: null, media: [], ...comment })),
  ];
  const reports = await db().report.groupBy({
    by: ['targetId', 'reason'],
    where: { state: 'OPEN', targetId: { in: items.map((item) => item.id) } },
    _count: true,
  });
  const complaints = Map.groupBy(reports, (row) => row.targetId);
  const decide = (targetType: string, targetId: string, state: string) => ({ targetType, targetId, state });
  return (
    <AdminPage title={t('admin.screen.moderation')}>
      <h2 className="text-lg font-bold">{t('admin.queue')}</h2>
      {items.length === 0 && <Empty text={t('admin.noQueue')} />}
      <ul className="grid grid-cols-[minmax(0,1fr)] gap-4 xl:grid-cols-2">
        {items.map((item) => (
          <li key={item.id} className="card space-y-3">
            <p className="text-muted text-sm">
              {t(`admin.item.${item.type}`)}: {item.user.surname} {item.user.name}, {formatShortDate(item.createdAt)} {formatTime(item.createdAt)}
            </p>
            {complaints.get(item.id)?.map((row) => (
              <p key={row.reason} className="text-danger text-sm font-medium">
                {t('admin.complaint', { reason: t(`blog.reason.${row.reason as 'RUDE'}`), count: row._count })}
              </p>
            ))}
            {item.title && <h3 className="font-bold">{item.title}</h3>}
            <p className="break-words whitespace-pre-wrap">{item.body}</p>
            {item.link && <p className="text-accent break-all">{item.link}</p>}
            {item.media.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {item.media.map((file, index) => (
                  <a key={file.id} href={fileUrl(file.fileKey)} target="_blank" rel="noopener" className="btn btn-secondary">
                    {t('admin.file')} {index + 1}
                  </a>
                ))}
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              <ActionButton label={t('admin.approve')} path="/api/admin/moderation" body={decide(item.type, item.id, 'VISIBLE')} className="btn btn-primary" />
              <ActionButton label={t('admin.hide')} path="/api/admin/moderation" body={decide(item.type, item.id, 'HIDDEN')} />
            </div>
          </li>
        ))}
      </ul>
      {boss && (
        <>
          <h2 className="text-lg font-bold">{t('admin.bugs')}</h2>
          {bugs.length === 0 && <Empty text={t('admin.noBugs')} />}
          <ul className="grid grid-cols-[minmax(0,1fr)] gap-4 xl:grid-cols-2">
            {bugs.map((bug) => (
              <li key={bug.id} className="card space-y-3">
                <p className="text-muted text-sm">
                  {t(`bug.categories.${bug.category as 'OTHER'}`)}: {bug.user.surname} {bug.user.name}, {formatShortDate(bug.createdAt)}{' '}
                  {formatTime(bug.createdAt)}
                </p>
                <p className="break-words whitespace-pre-wrap">{bug.description}</p>
                <details>
                  <summary className="min-h-11 cursor-pointer content-center text-sm font-medium">{t('admin.technical')}</summary>
                  <pre className="bg-surface-2 rounded-control overflow-x-auto p-3 text-xs" tabIndex={0}>
                    {JSON.stringify(bug.context, null, 2)}
                  </pre>
                </details>
                {bug.fileKey && (
                  <a href={fileUrl(bug.fileKey)} target="_blank" rel="noopener" className="text-accent inline-flex min-h-11 items-center font-medium underline">
                    {t('admin.file')}
                  </a>
                )}
                <div className="flex flex-wrap gap-2">
                  <ActionButton label={t('admin.resolved')} path={`/api/admin/bugs/${bug.id}`} body={{ state: 'UPHELD' }} className="btn btn-primary" />
                  <ActionButton label={t('admin.dismissed')} path={`/api/admin/bugs/${bug.id}`} body={{ state: 'DISMISSED' }} />
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </AdminPage>
  );
}
