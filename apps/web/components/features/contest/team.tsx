import { getLoadouts } from '@voyage/db';
import { CEFR_LEVELS, CEFR_NAMES, teamState, type TeamRole } from '@voyage/shared';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { PostForm } from '@/components/admin/post-form';
import { ActionButton } from '@/components/features/action-button';
import { Avatar } from '@/components/hero/hero';
import type { ContestView } from '@/lib/contest';
import { db } from '@/lib/db';
import { RoleSelect } from './role-select';

const person = { select: { id: true, publicName: true } } as const;

export async function ContestTeam({ view }: { view: ContestView }) {
  const open = view.contest.phase === 'REGISTRATION';
  return (
    <div className="space-y-5">
      {view.team && !view.team.solo ? <Roster view={view} open={open} /> : <Start view={view} open={open} />}
      <Seekers view={view} open={open} />
    </div>
  );
}

/** Three ways into a team: an invitation, a code or an own team. */
async function Start({ view: { user, contest, team }, open }: { view: ContestView; open: boolean }) {
  const t = await getTranslations('contest');
  if (team?.solo) return <p className="card">{t('soloEntered')}</p>;
  if (!open) return <p className="card">{t('closed')}</p>;
  const invitations = await db().teamInvitation.findMany({
    where: { userId: user!.id, state: 'PENDING', team: { eventId: contest.id } },
    orderBy: { createdAt: 'desc' },
    include: { team: { select: { name: true, motto: true } } },
  });
  const api = `/api/contests/${contest.id}`;
  return (
    <>
      {invitations.length > 0 && (
        <section className="card space-y-3">
          <h3 className="text-lg font-bold">{t('invitations')}</h3>
          <ul className="divide-border divide-y">
            {invitations.map((row) => (
              <li key={row.id} className="flex flex-wrap items-center gap-3 py-3">
                <span className="min-w-0 flex-1 basis-48">
                  <strong className="block break-words">{row.team.name}</strong>
                  <span className="text-muted text-sm">{t(`role.${row.role as TeamRole}`)}</span>
                </span>
                <ActionButton label={t('accept')} path={`/api/contests/invitations/${row.id}`} body={{ accept: true }} className="btn btn-primary" />
                <ActionButton label={t('refuse')} path={`/api/contests/invitations/${row.id}`} body={{ accept: false }} />
              </li>
            ))}
          </ul>
        </section>
      )}
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-2">
        <section className="card space-y-3">
          <h3 className="text-lg font-bold">{t('newTeam')}</h3>
          <PostForm path={`${api}/team`} submit={t('create')} success={t('created')}>
            <label className="grid gap-1 text-sm font-medium">
              <span>{t('teamName')}</span>
              <input name="name" required minLength={2} maxLength={40} className="field" />
            </label>
            <label className="grid gap-1 text-sm font-medium">
              <span>{t('motto')}</span>
              <input name="motto" maxLength={80} className="field" />
            </label>
            <RoleSelect value="CAPTAIN" />
          </PostForm>
        </section>
        <section className="card space-y-3">
          <h3 className="text-lg font-bold">{t('byCode')}</h3>
          <p className="text-muted">{t('byCodeText')}</p>
          <PostForm path={`${api}/join`} submit={t('join')} success={t('joined')}>
            <label className="grid gap-1 text-sm font-medium">
              <span>{t('code')}</span>
              <input name="code" required inputMode="numeric" pattern="[0-9]{6}" maxLength={6} autoComplete="off" className="field font-mono tracking-widest" />
            </label>
            <RoleSelect />
          </PostForm>
        </section>
      </div>
    </>
  );
}

async function Roster({ view: { user, contest, seat, team: found }, open }: { view: ContestView; open: boolean }) {
  const t = await getTranslations('contest');
  const [team, captain] = [found!, seat!.captain];
  const state = teamState({ confirmed: team.confirmed, members: team.members.length }, contest.maxTeam);
  const alone = team.members.length === 1;
  const path = `/api/contests/${contest.id}/team`;
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <section className="card space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <h3 className="mr-auto text-xl font-bold break-words">{team.name}</h3>
          <span className="bg-surface-2 rounded-control px-3 py-1 text-sm font-semibold">
            {t(`state.${state}`, { count: team.members.length, max: contest.maxTeam })}
          </span>
        </div>
        <p className="text-muted">
          {team.branch.name}
          {team.motto && `. “${team.motto}”`}
        </p>
        <ul className="space-y-2">
          {team.members.map((member) => (
            <li key={member.id} className="bg-surface-2 rounded-control flex min-h-14 flex-wrap items-center gap-3 px-4 py-2">
              <Link href={`/profile/${member.user.id}`} className="inline-flex min-h-11 min-w-0 flex-1 items-center font-semibold">
                {member.user.id === user!.id ? t('you') : member.user.publicName}
              </Link>
              <span className="text-muted text-sm">
                {t(`role.${member.role as TeamRole}`)}
                {member.captain && `, ${t('captain')}`}
              </span>
              {captain && !member.captain && (open || contest.phase === 'EVENT_DAY') && (
                <ActionButton
                  label={t('makeCaptain')}
                  path={path}
                  method="PATCH"
                  body={{ action: 'captain', userId: member.user.id }}
                  confirm={{ title: t('makeCaptain'), text: t('makeCaptainText', { name: member.user.publicName }) }}
                />
              )}
            </li>
          ))}
        </ul>
        {open && (
          <div className="flex flex-wrap items-center gap-3">
            {captain && !team.confirmed && team.members.length >= contest.minTeam && (
              <ActionButton
                label={t('confirm')}
                path={path}
                method="PATCH"
                body={{ action: 'confirm' }}
                className="btn btn-primary"
                confirm={{ title: t('confirm'), text: t('confirmText') }}
              />
            )}
            {(!captain || alone) && (
              <ActionButton
                label={t(alone ? 'deleteTeam' : 'leave')}
                path={path}
                method="DELETE"
                confirm={{ title: t(alone ? 'deleteTeam' : 'leave'), text: t(alone ? 'deleteText' : 'leaveText') }}
              />
            )}
            {captain && !alone && <p className="text-muted text-sm">{t('captainLeave')}</p>}
          </div>
        )}
      </section>
      {captain && open && !team.confirmed && (
        <section className="card space-y-1 text-center">
          <h3 className="font-semibold">{t('code')}</h3>
          <p className="font-mono text-4xl font-bold tracking-widest">{team.inviteCode}</p>
          <p className="text-muted text-sm">{t('codeHint')}</p>
        </section>
      )}
    </div>
  );
}

/** Students without a team. Captains invite them here, so nobody has to exchange contacts. */
async function Seekers({ view: { user, contest, seat, team }, open }: { view: ContestView; open: boolean }) {
  const t = await getTranslations('contest');
  if (!open) return null;
  const rows = await db().soloProfile.findMany({ where: { eventId: contest.id }, orderBy: { createdAt: 'desc' }, take: 100, include: { user: person } });
  const [loadouts, invited] = await Promise.all([
    getLoadouts(
      db(),
      rows.map((row) => row.userId),
    ),
    team ? db().teamInvitation.findMany({ where: { teamId: team.id }, select: { userId: true } }) : [],
  ]);
  const mine = rows.find((row) => row.userId === user!.id);
  const asked = new Set(invited.map((row) => row.userId));
  const api = `/api/contests/${contest.id}`;
  return (
    <section className="space-y-3">
      <div>
        <h3 className="text-lg font-bold">{t('seekers')}</h3>
        <p className="text-muted">{t('seekersText')}</p>
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
        {rows.length === 0 ? (
          <p className="card">{t('noSeekers')}</p>
        ) : (
          <ul className="space-y-3">
            {rows.map((row) => (
              <li key={row.id} className="card flex flex-wrap items-center gap-3">
                <Avatar loadout={loadouts.get(row.userId)!} />
                <div className="min-w-0 flex-1 basis-48">
                  <p className="font-bold">{row.userId === user!.id ? t('you') : row.user.publicName}</p>
                  <p className="text-muted text-sm">
                    {t(`role.${row.role as TeamRole}`)}, {CEFR_NAMES[row.level]}
                  </p>
                  {row.notes && <p className="break-words">{row.notes}</p>}
                </div>
                {seat?.captain &&
                  !team!.confirmed &&
                  (asked.has(row.userId) ? (
                    <span className="text-success font-medium">{t('invited')}</span>
                  ) : (
                    <ActionButton label={t('invite')} path={`${api}/invitations`} body={{ userId: row.userId }} className="btn btn-primary" />
                  ))}
              </li>
            ))}
          </ul>
        )}
        {!team && (
          <section className="card space-y-4">
            <h4 className="font-bold">{t('form')}</h4>
            <PostForm key={mine?.updatedAt.getTime() ?? 0} path={`${api}/solo`} submit={t('saveForm')} success={t('formSaved')} keep>
              <RoleSelect value={mine?.role} />
              <label className="grid gap-1 text-sm font-medium">
                <span>{t('level')}</span>
                <select name="level" defaultValue={mine?.level ?? user!.cefr ?? 'A2'} className="field">
                  {CEFR_LEVELS.map((level) => (
                    <option key={level} value={level}>
                      {CEFR_NAMES[level]}
                    </option>
                  ))}
                </select>
              </label>
              <label className="grid gap-1 text-sm font-medium">
                <span>{t('notes')}</span>
                <textarea name="notes" defaultValue={mine?.notes} maxLength={300} rows={3} className="field py-2" />
              </label>
            </PostForm>
            {mine && <ActionButton label={t('removeForm')} path={`${api}/solo`} method="DELETE" />}
          </section>
        )}
      </div>
    </section>
  );
}
