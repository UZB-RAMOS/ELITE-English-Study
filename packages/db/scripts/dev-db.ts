/** Local PostgreSQL without Docker. Data stays in .data/pg-voyage at the repository root. Ctrl+C stops it. */
import fs from 'node:fs';
import path from 'node:path';
import EmbeddedPostgres from 'embedded-postgres';

const port = Number(process.env.DEV_DB_PORT ?? 54329);
const databaseDir = path.resolve(import.meta.dirname, '../../../.data/pg-voyage');
const server = new EmbeddedPostgres({
  databaseDir,
  port,
  user: 'voyage',
  password: 'voyage',
  persistent: true,
  initdbFlags: ['--encoding=UTF8', '--locale=C'],
  onLog: () => undefined,
  onError: (message) => console.error(String(message)),
});

if (!fs.existsSync(path.join(databaseDir, 'PG_VERSION'))) await server.initialise();
await server.start();
const client = server.getPgClient();
await client.connect();
const { rowCount } = await client.query("SELECT 1 FROM pg_database WHERE datname = 'elite'");
await client.end();
if (!rowCount) await server.createDatabase('elite');
console.log(`PostgreSQL is ready on port ${port}`);

const stop = async () => {
  await server.stop();
  process.exit(0);
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
// The window of the program was closed.
process.on('SIGHUP', stop);
