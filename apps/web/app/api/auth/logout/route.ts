import { api } from '@/lib/api';
import { endSession } from '@/lib/session';

export const POST = api({ public: true }, endSession);
