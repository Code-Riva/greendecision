import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: './tests/browser',
  fullyParallel: false,
  workers: 1,
  maxFailures: 1,
  timeout: 45000,
  expect: { timeout: 10000 },
  reporter: [['list']],
  use: { baseURL: 'http://127.0.0.1:3100', channel: 'msedge', headless: true, viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1, actionTimeout: 10000, trace: 'retain-on-failure', screenshot: 'only-on-failure' },
  webServer: { command: 'npm.cmd run start -- --port 3100', url: 'http://127.0.0.1:3100', reuseExistingServer: false, timeout: 30000, env: { NEXT_TELEMETRY_DISABLED: '1', GREENDECISION_TEST_BUILD: '1' } },
});
