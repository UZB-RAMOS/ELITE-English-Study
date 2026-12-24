import { api } from '@/lib/api';
import { endOtherSessions } from '@/lib/session';

export const DELETE = api({}, ({ user }) => endOtherSessions(user.id));
