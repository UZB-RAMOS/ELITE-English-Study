import { execFileSync } from 'node:child_process';
import { rm } from 'node:fs/promises';
import { createServer } from 'node:net';
import path from 'node:path';
import EmbeddedPostgres from 'embedded-postgres';
import type { TestProject } from 'vitest/node';

declare module 'vitest' {
  export interface ProvidedContext {
    databaseUrl: string;
    /** For tests that break balances on purpose while other files check them. */
    isolatedUrl: string;
    /** Holds the sample content of the seed. */
    contentUrl: string;
  }
}

const freePort = () =>
  new Promise<number>((resolve, reject) => {
    const probe = createServer()
      .once('error', reject)
      .listen(0, '127.0.0.1', () => {
        const address = probe.address();
        probe.close(() => (address && typeof address === 'object' ? resolve(address.port) : reject(new Error('No port'))));
      });
  });

/** Every run gets its own throw-away PostgreSQL with the real migrations. */
export default async function setup(project: TestProject) {
  const root = path.resolve(import.meta.dirname, '..');
  const port = await freePort();
  const databaseDir = path.resolve(root, `../../.data/test-${process.pid}`);
  const server = new EmbeddedPostgres({
    databaseDir,
    port,
    user: 'test',
    password: 'test',
    // Removed below and not by the package: Windows keeps the files of a stopped server busy for a moment.
    persistent: true,
    initdbFlags: ['--encoding=UTF8', '--locale=C'],
    onLog: () => undefined,
    onError: () => undefined,
  });
  const stop = async () => {
    await server.stop();
    await rm(databaseDir, { recursive: true, force: true, maxRetries: 20, retryDelay: 250 });
  };
  await server.initialise();
  await server.start();
  try {
    await server.createDatabase('test');
    const databaseUrl = `postgresql://test:test@127.0.0.1:${port}/test`;
    execFileSync(process.execPath, [path.join(root, 'node_modules/prisma/build/index.js'), 'migrate', 'deploy'], {
      cwd: root,
      env: { ...process.env, DATABASE_URL: databaseUrl },
      stdio: 'pipe',
    });
    const client = server.getPgClient();
    await client.connect();
    await client.query('CREATE DATABASE isolated TEMPLATE test');
    await client.query('CREATE DATABASE content TEMPLATE test');
    await client.end();
    project.provide('databaseUrl', databaseUrl);
    project.provide('isolatedUrl', databaseUrl.replace(/test$/, 'isolated'));
    project.provide('contentUrl', databaseUrl.replace(/test$/, 'content'));
  } catch (error) {
    await stop();
    throw error;
  }
  return stop;
}
