import { expect, test } from '@playwright/test';
import { InitialReviewFlow } from '../../flows/staff/InitialReviewFlow';
import { createFreshPublicReport, prepareHodInitialReview } from '../../flows/staff/smartCaseSetup';

test('E2E-011 | Newly submitted report reaches staff initial review @e2e @public @staff @aapa @slow', async ({ browser }) => {
  test.setTimeout(720_000);
  console.log('[SETUP] Preparing Fresh Case');
  const report = await test.step('Smart setup: submit a fresh public report', () =>
    createFreshPublicReport(browser, 'E2E-011'));

  console.log('[TEST] HOD INITIAL REVIEW');
  const ready = await test.step('HoD opens and completes Initial Review', () =>
    prepareHodInitialReview(browser, report, {
      onInitialReviewDraft: async ({ page }) => {
        const task = page.locator('.task-edit-dialog:visible');

        await expect(task).toContainText('Reporter Info');
        await expect(task).toContainText('Report Details');

        // Reporter Information
        await expect(task).toContainText('Anonymous');
        await expect(task).toContainText('Employee');

        // Report Details submitted by the public reporter
        await expect(task).toContainText('Conflict of interest - Commercial');
        await expect(task).toContainText(report.submittedDescription!);
        await expect(task).toContainText('Synthetic Conflict of Interest Policy, supplier relationship disclosure requirements.');
        await expect(task).toContainText('Reviewed synthetic supplier evaluation records and observed the selection meeting during QA validation.');
        await expect(task).toContainText('Synthetic Procurement Office');
        await expect(task).toContainText('2026-09-01');
        await expect(task).toContainText('No');
      },
    }));
  try {
    const submission = new InitialReviewFlow(ready.hodPage).initialReviewSubmission;
    await expect(submission.taskContainer).toContainText(ready.caseId);
    await expect(submission.submissionActionSelect).toBeVisible();
    await expect(submission.submissionActionSelect).toBeEnabled();
  } finally {
    await ready.close();
  }
});
