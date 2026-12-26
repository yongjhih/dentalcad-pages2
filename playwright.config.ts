import { defineConfig } from '@playwright/test';
import fs from 'node:fs';

const macChrome = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const useSystemChrome = !process.env.CI && fs.existsSync(macChrome);

export default defineConfig({
  testDir: './e2e',
  timeout: 45_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list']],
  use: {
    baseURL: 'http://127.0.0.1:4179',
    trace: 'retain-on-failure',
    launchOptions: {
      ...(useSystemChrome ? { executablePath: macChrome } : {}),
      args: ['--enable-webgl', '--ignore-gpu-blocklist'],
    },
  },
  webServer: {
    command: 'node bin/dentalcad.mjs serve dist --port 4179',
    url: 'http://127.0.0.1:4179/index.html',
    reuseExistingServer: !process.env.CI,
    timeout: 20_000,
  },
});
