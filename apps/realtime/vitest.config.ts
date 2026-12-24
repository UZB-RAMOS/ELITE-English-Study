import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: { globalSetup: '../../packages/db/test/setup.ts', /* the files share one database */ fileParallelism: false, testTimeout: 30_000, hookTimeout: 90_000 },
});
