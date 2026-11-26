import { expect, test } from '@playwright/test';
import { existsSync, readFileSync } from 'node:fs';
import { FullAnonymousAnotherChannelReportData, FullAnonymousReportData } from '../../../data/e2e/FullAnonymousReportData';
import { SubmitReportPage } from '../../../pages/public/submit-report/SubmitReportPage';
import { ReportingNoticePage } from '../../../pages/public/ReportingNoticePage';
import { FollowUpAccessPage } from '../../../pages/public/follow-up/FollowUpAccessPage';
import { FollowUpCasePage } from '../../../pages/public/follow-up/FollowUpCasePage';
import { openIntakeStep } from '../../../helpers/public/openIntakeStep';

test('Full anonymous fixture maps to the current intake without submitting @public @regression', async ({ page }) => {
  const submit = new SubmitReportPage(page);
  const data = FullAnonymousReportData;
  await submit.open();
  await new ReportingNoticePage(page).next();
  await submit.reporterInfo.fill(data.reporter);
  await submit.reporterInfo.next();
  await submit.reportDetails.fill(data.reportDetails);
  await submit.reportDetails.next();
  await submit.individualsInvolved.fill(data.individualsInvolved);
  await expect(page.getByRole('button', { name: 'Select 1', exact: true })).toHaveText('+966');
  const audit = page.getByRole('checkbox', { name: 'Select this option if the reported matter involves a member of the Internal Audit team.', exact: true });
  await expect(audit).not.toBeChecked();
  await submit.individualsInvolved.fill({ canIdentify: 'Yes', involvesInternalAuditTeam: true });
  await expect(audit).toBeChecked();
  await submit.individualsInvolved.fill({ canIdentify: 'Yes', involvesInternalAuditTeam: false });
  await expect(audit).not.toBeChecked();
  await submit.individualsInvolved.next();
  await submit.entitiesInvolved.fill(data.entitiesInvolved);
  await submit.entitiesInvolved.next();
  await submit.previousReporting.fill(data.previousReporting);
  await submit.previousReporting.next();
  await submit.supportingDocuments.fill(data.supportingDocuments);
  await submit.supportingDocuments.next();
  await submit.declarationAndConsent.fill(data.declarationAndConsent);
  await submit.declarationAndConsent.verifyAcknowledgementChecked();
});

test('Current entity relationship is committed and retained after navigation @public @regression', async ({ page }) => {
  const submit = await openIntakeStep(page, 'entitiesInvolved');
  await submit.entitiesInvolved.fill({ canIdentify: 'Yes', entities: [
    { entityName: 'Synthetic Alignment Supplier', relationshipToReportedMatter: 'Supplier' }
  ] });
  await submit.entitiesInvolved.next();
  await submit.previousReporting.verifyLoaded();
  await submit.previousReporting.back();
  await expect(page.getByRole('textbox', { name: 'Entity Name 1', exact: true })).toHaveValue('Synthetic Alignment Supplier');
  await expect(page.getByRole('combobox', { name: 'How is this entity related to the reported matter? 1', exact: true })).toHaveValue('Supplier');
});

test('Another-channel fixture fills the current required fields @public @regression', async ({ page }) => {
  const submit = await openIntakeStep(page, 'previousReporting');
  const data = FullAnonymousAnotherChannelReportData.previousReporting;
  await submit.previousReporting.fill(data);
  await expect(page.locator('#firstnameprevio')).toHaveValue(data.fullName!);
  await expect(page.locator('#departmentpreviousrep')).toHaveValue(data.departmentName!);
  await expect(page.locator('#phoneprevrep')).toHaveValue(data.phoneNumber!);
  await expect(page.locator('#emailprevrep')).toHaveValue(data.emailAddress!);
  await submit.previousReporting.next();
  await submit.supportingDocuments.verifyLoaded();
});

for (const hasSystemReference of ['Yes', 'No'] as const) {
  test(`Platform previous-report branch ${hasSystemReference} accepts current data @public @regression`, async ({ page }) => {
    const submit = await openIntakeStep(page, 'previousReporting');
    await submit.previousReporting.fill({
      previouslyReported: 'Yes', reportingChannel: 'platform', hasSystemReference,
      ...(hasSystemReference === 'Yes' ? { referenceNumber: 'SYN1-PRV2-001A' } : { reportingDate: '2026-08-01' })
    });
    await submit.previousReporting.next();
    await submit.supportingDocuments.verifyLoaded();
  });
}

test('Existing QA report opens with current follow-up labels and mailbox editor @public @followup', async ({ page }) => {
  const sessionPath = 'storage/ui-review-session.json';
  test.skip(!existsSync(sessionPath), 'Requires locally saved QA report credentials; creates no new report.');
  const credentials = JSON.parse(readFileSync(sessionPath, 'utf8')) as { reference: string; pin: string };
  const access = new FollowUpAccessPage(page);
  await access.open();
  await access.access({ referenceNumber: credentials.reference, pin: credentials.pin });
  const report = new FollowUpCasePage(page);
  await report.expectLoaded();
  await report.viewReport();
  await expect(page.locator('[data-dialog-host] .section-body').first()).toBeVisible();
  await page.locator('[data-dialog-host]').getByRole('button', { name: 'Close', exact: true }).click();
  await page.getByRole('button', { name: 'Mailbox', exact: true }).click();
  await report.expectSecureMailboxVisible();
  await expect(page.frameLocator('iframe').first().locator('body[contenteditable="true"]')).toBeVisible();
});
