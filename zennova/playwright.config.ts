import { defineConfig } from '@playwright/test';
export default defineConfig({
  globalTeardown: './tests/finish.ts',
  testDir: 'tests',
  testMatch: '*.spec.ts',
  workers: 1,
  timeout: 60000,
  use: { baseURL: 'http://127.0.0.1:4173', channel: 'chrome' },
  webServer: {
    command: 'node tests/server.mjs',
    url: 'http://127.0.0.1:4173/health',
    timeout: 120000,
  },
});
