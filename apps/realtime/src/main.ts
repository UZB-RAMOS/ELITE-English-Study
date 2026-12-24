import { createDb } from '@voyage/db';
import { z } from 'zod';
import { createRealtime } from './server';

const env = z
  .object({
    DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
    SESSION_SECRET: z.string().min(32),
    APP_URL: z.url({ protocol: /^https?$/ }),
    /** Comma separated. The site itself is always allowed. */
    ALLOWED_ORIGINS: z.string().default(''),
    REALTIME_PORT: z.coerce.number().int().min(1).max(65_535).default(4100),
  })
  .safeParse(process.env);
if (!env.success) {
  console.error(`Realtime service: wrong environment: ${env.error.issues.map((issue) => issue.path.join('.')).join(', ')}`);
  process.exit(1);
}
const { DATABASE_URL, SESSION_SECRET, APP_URL, ALLOWED_ORIGINS, REALTIME_PORT } = env.data;
const origins = [
  APP_URL,
  ...ALLOWED_ORIGINS.split(',')
    .map((item) => item.trim())
    .filter(Boolean),
].map((item) => new URL(item).origin);
const db = createDb(DATABASE_URL);
const service = await createRealtime({ db, secret: SESSION_SECRET, origins });
await service.listen(REALTIME_PORT);
console.info(`Realtime service is ready on port ${REALTIME_PORT}`);
const stop = () =>
  void service
    .close()
    .then(() => db.$disconnect())
    .then(() => process.exit(0));
process.once('SIGTERM', stop);
process.once('SIGINT', stop);
