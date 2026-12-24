import { chooseTopic, confirmTeam, createTeam, leaveTeam, passCaptaincy } from '@voyage/db';
import { TEAM_ROLES } from '@voyage/shared';
import { z } from 'zod';
import { api } from '@/lib/api';
import { db } from '@/lib/db';
import { assertFeature } from '@/lib/features';

const roles = ['STUDENT' as const];
const create = z.object({ name: z.string().trim().min(2).max(40), motto: z.string().trim().max(80), role: z.enum(TEAM_ROLES) });
const change = z.discriminatedUnion('action', [
  z.object({ action: z.literal('confirm') }),
  z.object({ action: z.literal('topic'), topicId: z.string().max(40) }),
  z.object({ action: z.literal('captain'), userId: z.string().max(40) }),
]);
/** The branch comes from the account, never from the form. */
export const POST = api({ body: create, roles, perMinute: 10 }, async ({ user, params, body }) => {
  await assertFeature('contests');
  return createTeam(db(), user.id, { ...body, contestId: params.contestId! });
});
export const PATCH = api({ body: change, roles, perMinute: 20 }, async ({ user, params, body }) => {
  await assertFeature('contests');
  const contestId = params.contestId!;
  if (body.action === 'confirm') await confirmTeam(db(), user.id, contestId);
  else if (body.action === 'topic') await chooseTopic(db(), user.id, contestId, body.topicId);
  else await passCaptaincy(db(), user.id, contestId, body.userId);
  return null;
});
export const DELETE = api({ roles, perMinute: 10 }, async ({ user, params }) => {
  await leaveTeam(db(), user.id, params.contestId!);
  return null;
});
