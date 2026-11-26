import 'dotenv/config';
import { defineConfig, devices } from '@playwright/test';
import { getEnvironment } from './config/environments';

const environment = getEnvironment();

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 4 : undefined,
  timeout: 60_000,
  expect: {
    timeout: 10_000
  },
  reporter: [
    ['./reporters/workflowReporter.ts'],
    ['html', { outputFolder: 'playwright-report', open: 'never' }],
    ...(process.env.CI
      ? [['junit', { outputFile: 'test-results/junit.xml' }] as const]
      : [])
  ],
  use: {
    baseURL: environment.publicUrl,
    trace: process.env.CI ? 'on-first-retry' : 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    actionTimeout: 15_000,
    navigationTimeout: 30_000
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] }
    },
    {
      name: 'firefox',
      use: { ...devices['Desktop Firefox'] }
    },
    {
      name: 'webkit',
      use: { ...devices['Desktop Safari'] }
    }
  ]
});
