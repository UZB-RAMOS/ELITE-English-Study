import { pingPlay } from '@voyage/db';
import { api } from '@/lib/api';
import { db } from '@/lib/db';

export const POST = api({ roles: ['STUDENT'], perMinute: 10 }, ({ user }) => pingPlay(db(), user.id));
