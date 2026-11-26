import { defineConfig } from '@playwright/test';
import base from './playwright.config';
import { aapaHandoffFile } from './config/aapaWorkflow';
import { hodChromeUse } from './config/playwrightProfiles';

const approvalFile = aapaHandoffFile('approval');
const returnFile = aapaHandoffFile('return');
const groupChiefReturnFile = aapaHandoffFile('groupChiefReturn');
export default defineConfig({
  ...base,
  outputDir: 'test-results-hod',
  workers: 1,
  projects: [{
    name: 'approval-assignment',
    testMatch: '**/09-public-to-lead-investigator-assignment.e2e.spec.ts',
    metadata: { assignmentResultFile: approvalFile }, retries: 0, use: hodChromeUse,
  }, {
    name: 'approval-preparation',
    testMatch: '**/10-lead-aapa-preparation.e2e.spec.ts',
    dependencies: ['approval-assignment'],
    metadata: { assignmentResultFile: approvalFile }, retries: 0, use: hodChromeUse,
  }, {
    name: 'chromium',
    dependencies: ['approval-preparation'],
    testMatch: '**/13-hod-aapa-review.e2e.spec.ts',
    grep: /submits AAPA for approval/,
    metadata: { assignmentResultFile: approvalFile },
    retries: 0,
    use: hodChromeUse,
  }, {
    name: 'group-chief',
    grep: /Group Chief approval/,
    testMatch: '**/14-group-chief-aapa-review.e2e.spec.ts',
    dependencies: ['chromium'],
    metadata: { assignmentResultFile: approvalFile }, retries: 0, use: hodChromeUse,
  }, {
    name: 'return-assignment',
    testMatch: '**/09-public-to-lead-investigator-assignment.e2e.spec.ts',
    metadata: { assignmentResultFile: returnFile }, retries: 0, use: hodChromeUse,
  }, {
    name: 'return-preparation',
    testMatch: '**/10-lead-aapa-preparation.e2e.spec.ts',
    dependencies: ['return-assignment'],
    metadata: { assignmentResultFile: returnFile }, retries: 0, use: hodChromeUse,
  }, {
    name: 'chromium-return',
    testMatch: '**/13-hod-aapa-review.e2e.spec.ts',
    grep: /returns AAPA for revision/,
    dependencies: ['return-preparation'],
    metadata: { assignmentResultFile: returnFile }, retries: 0, use: hodChromeUse,
  }, {
    name: 'group-return-assignment',
    testMatch: '**/09-public-to-lead-investigator-assignment.e2e.spec.ts',
    metadata: { assignmentResultFile: groupChiefReturnFile }, retries: 0, use: hodChromeUse,
  }, {
    name: 'group-return-preparation',
    testMatch: '**/10-lead-aapa-preparation.e2e.spec.ts',
    dependencies: ['group-return-assignment'],
    metadata: { assignmentResultFile: groupChiefReturnFile }, retries: 0, use: hodChromeUse,
  }, {
    name: 'group-return-hod',
    testMatch: '**/13-hod-aapa-review.e2e.spec.ts',
    grep: /submits AAPA for approval/,
    dependencies: ['group-return-preparation'],
    metadata: { assignmentResultFile: groupChiefReturnFile }, retries: 0, use: hodChromeUse,
  }, {
    name: 'group-chief-return',
    testMatch: '**/14-group-chief-aapa-review.e2e.spec.ts',
    grep: /Group Chief return/,
    dependencies: ['group-return-hod'],
    metadata: { assignmentResultFile: groupChiefReturnFile }, retries: 0, use: hodChromeUse,
  }],
});
