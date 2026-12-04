import { defineConfig, devices } from '@playwright/test';
import dotenv from 'dotenv';
import path from 'path';

// Load environment variables if present
dotenv.config({ path: path.resolve(__dirname, '.env') });
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const WEB_CLIENT_URL = process.env.WEB_CLIENT_URL || 'http://localhost:3002';
const WEB_ADMIN_URL = process.env.WEB_ADMIN_URL || 'http://localhost:3003';

export default defineConfig({
  testDir: './tests',
  timeout: 60_000,
  expect: {
    timeout: 10_000,
  },
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 1,
  workers: process.env.CI ? 1 : 2,
  reporter: [
    ['list'],
    ['html', { outputFolder: 'playwright-report', open: 'never' }],
  ],
  use: {
    actionTimeout: 15_000,
    navigationTimeout: 30_000,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
  projects: [
    {
      name: 'web-client',
      testMatch: ['*client*.spec.ts', '*buyer*.spec.ts', '*map*.spec.ts'],
      use: {
        ...devices['Desktop Chrome'],
        baseURL: WEB_CLIENT_URL,
      },
    },
    {
      name: 'web-admin',
      testMatch: ['*admin*.spec.ts', '*seller*.spec.ts', '*moderation*.spec.ts', '*rbac*.spec.ts'],
      use: {
        ...devices['Desktop Chrome'],
        baseURL: WEB_ADMIN_URL,
      },
    },
    {
      name: 'cross-app',
      testMatch: ['*smoke*.spec.ts', '*cross*.spec.ts', '*multi*.spec.ts', '*e2e*.spec.ts', '*ai*.spec.ts', '*responsive*.spec.ts'],
      use: {
        ...devices['Desktop Chrome'],
        baseURL: WEB_CLIENT_URL,
      },
    },
  ],
});
