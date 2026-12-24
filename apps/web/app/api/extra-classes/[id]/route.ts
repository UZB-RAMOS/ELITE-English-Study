import { cancelExtraClass } from '@voyage/db';
import { api } from '@/lib/api';
import { db } from '@/lib/db';

export const DELETE = api({ roles: ['STUDENT'] }, ({ user, params }) => cancelExtraClass(db(), user.id, params.id!));
