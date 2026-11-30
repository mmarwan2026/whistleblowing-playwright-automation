import { test } from '@playwright/test';
import { createFreshFollowUpReport, verifyFollowUpMessage, type ReporterType } from '../../flows/public/followUpMessageScenario';

for (const type of ['Anonymous', 'Identified'] as const satisfies readonly ReporterType[]) {
  const testId = type === 'Anonymous' ? 'E2E-010-A' : 'E2E-010-B';
  test(`${testId} | ${type} reporter can send and retrieve a secure follow-up message @e2e @public @followup`,
    async ({ browser }) => {
      test.setTimeout(300_000);
      console.log(`[SETUP] Preparing Fresh ${type} Report`);
      const credentials = await test.step(`Smart setup: create a fresh ${type.toLowerCase()} report`,
        () => createFreshFollowUpReport(browser, type));
      console.log(`[TEST] ${type.toUpperCase()} FOLLOW-UP MESSAGE`);
      await verifyFollowUpMessage(browser, credentials, type);
    });
}
