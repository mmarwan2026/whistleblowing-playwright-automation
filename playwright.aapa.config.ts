import { aapaHandoffFile } from './config/aapaWorkflow';
import { defineConfig, devices } from '@playwright/test';
import base from './playwright.config';

const assignmentResultFile = aapaHandoffFile('approval');

export default defineConfig({
  ...base,
  workers: 1,
  projects: [
    {
      name: 'chromium-assignment',
      testMatch: '**/09-public-to-lead-investigator-assignment.e2e.spec.ts',
      retries: 0,
      metadata: { assignmentResultFile },
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'chromium',
      testMatch: '**/10-lead-aapa-preparation.e2e.spec.ts',
      dependencies: ['chromium-assignment'],
      retries: 0,
      metadata: { assignmentResultFile },
      use: { ...devices['Desktop Chrome'] },
    },
  ],
});
