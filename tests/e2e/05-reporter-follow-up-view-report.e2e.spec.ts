import { randomUUID } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';
import {
  FullAnonymousAnotherChannelReportData,
  FullAnonymousFirstTimeReportData,
  FullAnonymousReportData,
} from '../../data/e2e/FullAnonymousReportData';
import {
  FullIdentifiedAnotherChannelReportData,
  FullIdentifiedFirstTimeReportData,
  FullIdentifiedReportData,
} from '../../data/e2e/FullIdentifiedReportData';
import { AnonymousReportFlow } from '../../flows/public/AnonymousReportFlow';
import { IdentifiedReportFlow } from '../../flows/public/IdentifiedReportFlow';
import { FollowUpFlow } from '../../flows/public/FollowUpFlow';
import type { ReportData } from '../../models/public/ReportData';
import type { FollowUpCredentials } from '../../models/public/FollowUpCredentials';
import { verifyFollowUpReportSections } from '../../assertions/followUpReportVerification';
import { loggedWorkflowStep, logVerifiedReportCredentials } from '../../utils/workflowLogger';

type ReportingType = 'Anonymous' | 'Identified';
type Scenario = {
  name: string;
  testId: string;
  data: ReportData | Omit<ReportData, 'declarationAndConsent'>;
  individuals: 'Yes' | 'No';
  entities: 'Yes' | 'No';
  documents: 'Yes' | 'No';
};

const summary = { passed: 0, failed: 0, verified: 0, expected: 0, hidden: 0, missing: 0, failedFields: 0, started: Date.now() };

const stage = (role: 'Reporter' | 'System' | 'Verify', action: string) =>
  ({ caseId: () => undefined, role, action });

function buildReport(scenario: Scenario, type: ReportingType): ReportData {
  const report: ReportData = { ...structuredClone(scenario.data), declarationAndConsent: { acknowledged: true } };
  const runId = randomUUID();
  report.reportDetails.incidentDescription += ` (synthetic run ${runId})`;
  if (type === 'Identified') report.reporter.emailAddress = `identified-follow-up-${runId}@example.test`;
  if (scenario.individuals === 'No') report.individualsInvolved = { canIdentify: 'No' };
  if (scenario.entities === 'No') report.entitiesInvolved = { canIdentify: 'No' };
  if (scenario.documents === 'No') report.supportingDocuments = { hasSupportingDocuments: 'No' };
  expect(report.individualsInvolved.canIdentify).toBe(scenario.individuals);
  expect(report.entitiesInvolved.canIdentify).toBe(scenario.entities);
  expect(report.supportingDocuments.hasSupportingDocuments).toBe(scenario.documents);
  return report;
}

async function verifyHiddenSections(page: Page, report: ReportData): Promise<number> {
  const bodies = page.locator('[data-dialog-host] .section-body');
  await expect(page.locator('[data-dialog-host]').getByText('Declaration and Consent', { exact: true })).toHaveCount(0);
  let verified = 1;
  if (report.individualsInvolved.canIdentify === 'No') {
    await expect(bodies.nth(2).getByRole('row')).toHaveCount(1);
    verified++;
  }
  if (report.entitiesInvolved.canIdentify === 'No') {
    await expect(bodies.nth(3).getByRole('row')).toHaveCount(1);
    verified++;
  }
  if (report.supportingDocuments.hasSupportingDocuments === 'No') {
    await expect(bodies.nth(5).getByRole('row')).toHaveCount(1);
    verified++;
  }
  return verified;
}

async function verifySubmittedReport(page: Page, credentials: FollowUpCredentials, report: ReportData): Promise<void> {
  const followUp = new FollowUpFlow(page);
  await loggedWorkflowStep('Open the Follow-Up page',
    stage('Reporter', 'Open Follow-Up Page'), async () => {
      await followUp.accessPage.open();
      await followUp.accessPage.verifyLoaded();
    });
  await loggedWorkflowStep('Enter and verify this report’s credentials',
    stage('Reporter', 'Enter Report Credentials'), async () => {
      await followUp.accessPage.fillReferenceNumber(credentials.referenceNumber);
      await followUp.accessPage.fillAccessKey(credentials.pin);
      await followUp.accessPage.verifyCredentialsEntered(credentials);
    });
  await loggedWorkflowStep('Access and open the matching submitted report',
    stage('Reporter', 'View Follow-Up Report'), async () => {
      await followUp.accessPage.clickAccessMyCase();
      await followUp.casePage.expectLoaded();
      await followUp.casePage.expectReferenceNumber(credentials.referenceNumber);
      await followUp.casePage.viewReport();
    });
  const coverage = await verifyFollowUpReportSections(page, report);
  summary.expected += coverage.expectedVisible;
  summary.verified += coverage.verified;
  summary.hidden += coverage.visibilityChecks + await verifyHiddenSections(page, report);
  summary.missing += coverage.missing.length;
  summary.failedFields += coverage.failed.length;
  console.log(`[COVERAGE] expected=${coverage.expectedVisible} verified=${coverage.verified} failed=${coverage.failed.length} hidden=${coverage.hidden.length} missing=${coverage.missing.length}`);

  // Reload the authenticated case and verify that the saved report still matches.
  await loggedWorkflowStep('Reload and verify saved report',
    stage('Verify', 'Report Persistence After Reload'), async () => {
      await page.reload();
      if (await page.getByRole('heading', { name: 'Follow Up on a Report', level: 1 }).isVisible()) {
        await followUp.accessPage.access(credentials);
      }
      await followUp.casePage.expectLoaded();
      await followUp.casePage.expectReferenceNumber(credentials.referenceNumber);
      await followUp.casePage.viewReport();
      const persisted = await verifyFollowUpReportSections(page, report);
      summary.expected += persisted.expectedVisible;
      summary.verified += persisted.verified;
      summary.hidden += persisted.visibilityChecks + await verifyHiddenSections(page, report);
      summary.missing += persisted.missing.length;
      summary.failedFields += persisted.failed.length;
      expect(persisted.failed, 'Persisted report field mismatches').toEqual([]);
      expect(persisted.missing, 'Persisted report missing fields').toEqual([]);
    });
}

function addScenarios(type: ReportingType, scenarios: Scenario[]): void {
  test.describe(`${type} Follow-Up View Report`, () => {
    for (const scenario of scenarios) {
      test(`${scenario.testId} | ${type} follow-up opens View Report for ${scenario.name} @e2e @public @followup`,
        async ({ browser }) => {
          test.setTimeout(180_000);
          console.log(`[SETUP] ${scenario.testId} | ${type} | ${scenario.name} | Individuals=${scenario.individuals} Entities=${scenario.entities} Documents=${scenario.documents}`);
          const started = Date.now();
          try {
          const report = buildReport(scenario, type);

          console.log(`[SETUP] FRESH ${type.toUpperCase()} REPORT`);
          const submissionContext = await browser.newContext();
          let credentials: FollowUpCredentials;
          try {
            const submissionPage = await submissionContext.newPage();
            credentials = await loggedWorkflowStep(`Submit a fresh ${type.toLowerCase()} report`,
              stage('Reporter', `Submit ${type} Report`), async () => {
                return type === 'Identified'
                  ? new IdentifiedReportFlow(submissionPage).submit(report, scenario.testId)
                  : new AnonymousReportFlow(submissionPage).submit(report, scenario.testId);
              });
            logVerifiedReportCredentials(credentials.referenceNumber, credentials.pin,
              { role: 'System', action: 'Verify Report Submission' });
            console.log('[PASS]  System      | Fresh report submitted; access code masked');
          } finally {
            await submissionContext.close();
          }

          console.log('[TEST] FOLLOW-UP VIEW REPORT');
          const followUpContext = await browser.newContext();
          try {
            await verifySubmittedReport(await followUpContext.newPage(), credentials, report);
          } finally {
            await followUpContext.close();
          }
          summary.passed++;
          console.log(`[PASS]  System      | Scenario ${scenario.testId} completed in ${Date.now() - started}ms`);
          } catch (error) {
            summary.failed++;
            console.error(`[FAIL]  System      | Scenario ${scenario.testId} failed after ${Date.now() - started}ms`);
            throw error;
          }
        });
    }
  });
}

addScenarios('Anonymous', [
  { name: 'platform reporting - full details', testId: 'E2E-014', data: FullAnonymousReportData, individuals: 'Yes', entities: 'Yes', documents: 'Yes' },
  { name: 'another reporting channel - mixed details', testId: 'E2E-015', data: FullAnonymousAnotherChannelReportData, individuals: 'No', entities: 'Yes', documents: 'No' },
  { name: 'first-time reporting - mixed details', testId: 'E2E-016', data: FullAnonymousFirstTimeReportData, individuals: 'Yes', entities: 'No', documents: 'No' },
  { name: 'platform reporting - minimum details', testId: 'E2E-014-B', data: FullAnonymousReportData, individuals: 'No', entities: 'No', documents: 'No' },
]);

addScenarios('Identified', [
  { name: 'platform reporting - full details', testId: 'E2E-017', data: FullIdentifiedReportData, individuals: 'Yes', entities: 'Yes', documents: 'Yes' },
  { name: 'another reporting channel - mixed details', testId: 'E2E-018', data: FullIdentifiedAnotherChannelReportData, individuals: 'Yes', entities: 'No', documents: 'Yes' },
  { name: 'first-time reporting - mixed details', testId: 'E2E-019', data: FullIdentifiedFirstTimeReportData, individuals: 'No', entities: 'Yes', documents: 'Yes' },
  { name: 'platform reporting - minimum details', testId: 'E2E-017-B', data: FullIdentifiedReportData, individuals: 'No', entities: 'No', documents: 'No' },
]);

test.afterAll(() => {
  const total = summary.passed + summary.failed;
  const skipped = 8 - total;
  console.log(`[COVERAGE] FINAL scenarios=8 passed=${summary.passed} failed=${summary.failed} skipped=${skipped} passRate=${total ? (100 * summary.passed / total).toFixed(1) : '0.0'}% expected=${summary.expected} verified=${summary.verified} failedFields=${summary.failedFields} missing=${summary.missing} verifiedHidden=${summary.hidden} duration=${Date.now() - summary.started}ms status=${summary.failed ? 'FAILED' : 'PASSED'}`);
});
