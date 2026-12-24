import { finishReadingLesson } from '@voyage/db';
import { economyConfig } from '@voyage/shared';
import { api } from '@/lib/api';
import { db } from '@/lib/db';

export const POST = api({ roles: ['STUDENT'] }, ({ user, params }) => finishReadingLesson(db(), user.id, params.lessonId!, economyConfig));
