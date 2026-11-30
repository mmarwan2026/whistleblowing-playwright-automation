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
import { verifyFollowUpReportSections, type Coverage } from '../../assertions/followUpReportVerification';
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

const stage = (role: 'Reporter' | 'System' | 'Verify', action: string) =>
  ({ caseId: () => undefined, role, action, compact: true });

const branchLabel = (scenario: Scenario): string => scenario.name.startsWith('another')
  ? 'Another Channel' : scenario.name.startsWith('first-time') ? 'First-Time' : 'Platform Reporting';

const detailsLabel = (scenario: Scenario): string => scenario.name.includes('full')
  ? 'Full Details' : scenario.name.includes('minimum') ? 'Minimum Details' : 'Mixed Details';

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

async function verifySubmittedReport(page: Page, credentials: FollowUpCredentials, report: ReportData): Promise<Coverage> {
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
  console.log('[VERIFICATION]');
  const coverage = await verifyFollowUpReportSections(page, report, true, true);
  const hiddenChecks = coverage.visibilityChecks + await verifyHiddenSections(page, report);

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
      const persisted = await verifyFollowUpReportSections(page, report, false);
      await verifyHiddenSections(page, report);
      expect(persisted.failed, 'Persisted report field mismatches').toEqual([]);
      expect(persisted.missing, 'Persisted report missing fields').toEqual([]);
    });
  return { ...coverage, hidden: coverage.hidden, visibilityChecks: hiddenChecks };
}

function addScenarios(type: ReportingType, scenarios: Scenario[]): void {
  test.describe(`${type} Follow-Up View Report`, () => {
    for (const [index, scenario] of scenarios.entries()) {
      test(`${scenario.testId} | ${type} follow-up opens View Report for ${scenario.name} @e2e @public @followup`,
        async ({ browser }) => {
          test.setTimeout(180_000);
          const ordinal = type === 'Anonymous' ? index + 1 : index + 5;
          console.log(`\n[${String(ordinal).padStart(2, '0')}/08] ${scenario.testId} | ${type} | ${branchLabel(scenario)}`);
          console.log(detailsLabel(scenario));
          console.log('-'.repeat(48));
          console.log(`Individuals : ${scenario.individuals}`);
          console.log(`Entities    : ${scenario.entities}`);
          console.log(`Documents   : ${scenario.documents}`);
          let phase = 'Report Submission';
          try {
          const report = buildReport(scenario, type);

          console.log('[SETUP]');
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
              { role: 'System', action: 'Verify Report Submission', compact: true });
          } finally {
            await submissionContext.close();
          }

          phase = 'Follow-Up Access';
          console.log('[FOLLOW-UP]');
          const followUpContext = await browser.newContext();
          try {
            phase = 'Report Verification';
            const coverage = await verifySubmittedReport(await followUpContext.newPage(), credentials, report);
            const applicable = coverage.expectedVisible;
            console.log(`[COVERAGE] Verified: ${coverage.verified}/${applicable} | Hidden: ${coverage.hidden.length} | Missing: ${coverage.missing.length}`);
          } finally {
            await followUpContext.close();
          }
          console.log('[RESULT] PASSED');
          } catch (error) {
            console.error(`[ERROR] ${error instanceof Error ? error.message.split('\n')[0] : String(error)}`);
            console.error(`[PHASE] ${phase}`);
            console.error('[RESULT] FAILED');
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
