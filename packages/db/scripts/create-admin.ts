/** Creates the first administrator of a new installation: ADMIN_LOGIN=director pnpm --filter @voyage/db admin. Later ones are added in the staff panel. */
import { searchKey, temporaryPassword } from '@voyage/shared';
import { hash } from '@node-rs/argon2';
import { createDb } from '../src';

const login = process.env.ADMIN_LOGIN?.trim() ?? '';
if (!/^[\w.-]{3,40}$/.test(login)) throw new Error('Set ADMIN_LOGIN: 3 to 40 Latin letters, digits, dots or dashes');
const db = createDb(process.env.DATABASE_URL ?? '');
if (await db.user.count({ where: { role: 'SUPER_ADMIN', active: true } })) throw new Error('An administrator already exists. Add others in the staff panel');
const password = temporaryPassword();
const admin = await db.user.create({
  data: {
    login,
    loginKey: searchKey(login),
    passwordHash: await hash(password),
    mustChangePassword: true,
    role: 'SUPER_ADMIN',
    surname: 'Administrator',
    name: login,
    nameKey: searchKey(`Administrator ${login}`),
    publicName: 'Administrator',
    placement: 'SKIPPED',
  },
});
await db.auditLog.create({ data: { actorId: admin.id, action: 'CREATE', targetType: 'User', targetId: admin.id } });
await db.$disconnect();
console.log(`Login: ${login}\nOne-time password: ${password}\nIt must be changed at the first sign-in and is not shown again.`);
