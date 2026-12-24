import { createDb, type Db } from '@voyage/db';
import { env } from './env';

const store = globalThis as typeof globalThis & { voyageDb?: Db };

/** One client per process; the global survives hot reloads in development. */
export const db = (): Db => (store.voyageDb ??= createDb(env().DATABASE_URL));
