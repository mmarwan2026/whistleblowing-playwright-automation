import { defineConfig } from '@playwright/test';
import { resolve } from 'node:path';
import base from './playwright.config';
import { hodChromeUse } from './config/playwrightProfiles';

const assignmentResultFile = resolve('test-results-hod-modify/assigned-case.json');
export default defineConfig({
  ...base,
  outputDir: 'test-results-hod-modify/evidence',
  workers: 1,
  retries: 0,
  projects: [
    {
      name: 'assignment',
      testMatch: '**/09-public-to-lead-investigator-assignment.e2e.spec.ts',
      metadata: { assignmentResultFile },
      use: hodChromeUse,
    },
    {
      name: 'chrome',
      testMatch: '**/16-lead-to-hod-modify-return.e2e.spec.ts',
      dependencies: ['assignment'],
      metadata: { assignmentResultFile },
      use: hodChromeUse,
    },
  ],
});
