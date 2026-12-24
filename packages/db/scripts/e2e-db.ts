/** Recreates the browser-test database from the migrations and the seed. Only a name ending in `_e2e` is ever dropped. */
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { Client } from 'pg';

const root = path.resolve(import.meta.dirname, '..');
const url = new URL(process.env.DATABASE_URL ?? '');
const name = url.pathname.slice(1);
if (!/^\w+_e2e$/.test(name)) throw new Error('DATABASE_URL must point at a database whose name ends in _e2e');
const admin = new URL(url);
admin.pathname = '/postgres';
const client = new Client({ connectionString: admin.href });
await client.connect();
await client.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
await client.query(`CREATE DATABASE "${name}"`);
await client.end();
const run = (...args: string[]) => execFileSync(process.execPath, args, { cwd: root, env: process.env, stdio: 'inherit' });
run('node_modules/prisma/build/index.js', 'migrate', 'deploy');
run('node_modules/tsx/dist/cli.mjs', 'prisma/seed.ts');
