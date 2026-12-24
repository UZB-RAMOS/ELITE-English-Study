import path from 'node:path';
import { defineConfig } from '@playwright/test';

process.loadEnvFile(path.resolve(import.meta.dirname, '../../.env'));
const url = new URL(process.env.DATABASE_URL!);
if (!url.pathname.endsWith('_e2e')) url.pathname += '_e2e';
/** The bot talks to e2e/fake-telegram.ts, so no test ever reaches Telegram. */
const telegram = {
  TELEGRAM_BOT_TOKEN: 'test-token',
  TELEGRAM_BOT_USERNAME: 'voyage_demo_bot',
  TELEGRAM_CHANNEL_URL: 'https://t.me/voyage_demo',
  TELEGRAM_API_URL: 'http://127.0.0.1:4199',
};
const env = { DATABASE_URL: url.href, LLM_PROVIDER: 'mock', ...telegram };

/**
 * The computers of GitHub have no graphics card. Told so, Chrome draws without one at once; otherwise it looks for a card first, and for some
 * seconds the page gets no frame at all. They are also slower, so an answer may take longer there.
 */
const onGitHub = Boolean(process.env.CI);

/** Uses the Chrome that is already installed. Expects production builds of both services (`pnpm build`). The test database is recreated on every run. */
export default defineConfig({
  testDir: './e2e',
  outputDir: './test-results',
  workers: 2,
  fullyParallel: true,
  forbidOnly: onGitHub,
  expect: { timeout: onGitHub ? 15_000 : 5_000 },
  timeout: onGitHub ? 60_000 : 30_000,
  // On GitHub every failed test is also written on the page of the run, which can be read without signing in.
  reporter: onGitHub ? [['list'], ['github']] : [['list']],
  use: {
    launchOptions: {
      args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', ...(onGitHub ? ['--disable-gpu', '--disable-software-rasterizer'] : [])],
    },
    baseURL: 'http://localhost:3100',
    channel: 'chrome',
    locale: 'uz-UZ',
    timezoneId: 'Asia/Tashkent',
    trace: 'retain-on-failure',
  },
  webServer: [
    {
      command: 'node ../../packages/db/node_modules/tsx/dist/cli.mjs ../../packages/db/scripts/e2e-db.ts && node node_modules/next/dist/bin/next start -p 3100',
      env,
      url: 'http://localhost:3100/login',
      reuseExistingServer: false,
      timeout: 180_000,
    },
    { command: 'node e2e/fake-telegram.ts', url: 'http://127.0.0.1:4199/calls', reuseExistingServer: false },
    {
      command: 'node --env-file=../../.env dist/main.js',
      env,
      cwd: '../realtime',
      url: 'http://localhost:4100/health',
      reuseExistingServer: false,
      timeout: 60_000,
    },
  ],
});
