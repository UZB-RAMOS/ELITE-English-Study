import { viewElement } from '@voyage/db';
import { economyConfig } from '@voyage/shared';
import { api } from '@/lib/api';
import { db } from '@/lib/db';

export const POST = api({ roles: ['STUDENT'], perMinute: 120 }, ({ user, params }) => viewElement(db(), user.id, params.elementId!, economyConfig));
