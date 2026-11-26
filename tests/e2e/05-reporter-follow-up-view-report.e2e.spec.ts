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
import { FollowUpFlow } from '../../flows/public/FollowUpFlow';
import { submitAndValidate } from '../../helpers/public/submitReportAssertions';
import type { ReportData } from '../../models/public/ReportData';
import type { FollowUpCredentials } from '../../models/public/FollowUpCredentials';
import { ReportingNoticePage } from '../../pages/public/ReportingNoticePage';
import { SubmitReportPage } from '../../pages/public/submit-report/SubmitReportPage';
import { verifyFollowUpReportSections } from '../../assertions/followUpReportVerification';
import { loggedWorkflowStep, logVerifiedReportCredentials } from '../../utils/workflowLogger';

type ReportingType = 'Anonymous' | 'Identified';
type Scenario = {
  name: string;
  testId: string;
  data: ReportData | Omit<ReportData, 'declarationAndConsent'>;
  noDetails?: boolean;
};

const stage = (role: 'Reporter' | 'System', action: string) =>
  ({ caseId: () => undefined, role, action });

// Preserve the identified submission's file and declaration assertions from Test 06.
async function submitFullIdentifiedReport(page: Page, data: ReportData, testId: string): Promise<FollowUpCredentials> {
  const submit = new SubmitReportPage(page);
  const notice = new ReportingNoticePage(page);
  await submit.open();
  await notice.verifyLoaded();
  await notice.next();
  await submit.reporterInfo.verifyLoaded();
  await submit.reporterInfo.fill(data.reporter);
  await submit.reporterInfo.next();
  await submit.reportDetails.verifyLoaded();
  await submit.reportDetails.fill(data.reportDetails);
  await submit.reportDetails.next();
  await submit.individualsInvolved.verifyLoaded();
  await submit.individualsInvolved.fill(data.individualsInvolved);
  await submit.individualsInvolved.next();
  await submit.entitiesInvolved.verifyLoaded();
  await submit.entitiesInvolved.fill(data.entitiesInvolved);
  await submit.entitiesInvolved.next();
  await submit.previousReporting.verifyLoaded();
  await submit.previousReporting.fill(data.previousReporting);
  await submit.previousReporting.next();
  await submit.supportingDocuments.verifyLoaded();
  await submit.supportingDocuments.fill(data.supportingDocuments);
  if (data.supportingDocuments.hasSupportingDocuments === 'Yes') {
    await submit.supportingDocuments.verifyFileUploaded('AI_Summary_Valid_PDF.pdf');
    await expect(page.locator('textarea[id^="evidence-description-"]'))
      .toHaveValue('Synthetic supporting document for evidence-flow validation.');
  }
  await submit.supportingDocuments.next();
  await submit.declarationAndConsent.verifyLoaded();
  await submit.declarationAndConsent.acceptAcknowledgement();
  await submit.declarationAndConsent.verifyAcknowledgementChecked();
  const result = await submitAndValidate(page, submit, testId);
  expect(result.pin, 'Identified report should generate a follow-up access code').toBeTruthy();
  return { referenceNumber: result.reference, pin: result.pin };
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
  await verifyFollowUpReportSections(page, report);
  await loggedWorkflowStep('Confirm all applicable submitted fields match',
    stage('System', 'All Applicable Submitted Fields Match'),
    () => followUp.casePage.expectSubmittedReport(report, true));
}

function addScenarios(type: ReportingType, scenarios: Scenario[]): void {
  test.describe(`${type} Follow-Up View Report`, () => {
    for (const scenario of scenarios) {
      test(`${scenario.testId} | ${type} follow-up opens View Report for ${scenario.name} @e2e @public @followup`,
        async ({ browser }) => {
          const report: ReportData = {
            ...structuredClone(scenario.data), declarationAndConsent: { acknowledged: true },
          };
          const runId = randomUUID();
          report.reportDetails.incidentDescription += ` (synthetic run ${runId})`;
          if (type === 'Identified') report.reporter.emailAddress = `identified-follow-up-${runId}@example.test`;
          if (scenario.noDetails) {
            report.individualsInvolved = { canIdentify: 'No' };
            report.entitiesInvolved = { canIdentify: 'No' };
            report.supportingDocuments = { hasSupportingDocuments: 'No' };
          }

          console.log(`[SETUP] FRESH ${type.toUpperCase()} REPORT`);
          const submissionContext = await browser.newContext();
          let credentials: FollowUpCredentials;
          try {
            const submissionPage = await submissionContext.newPage();
            credentials = await loggedWorkflowStep(`Submit a fresh ${type.toLowerCase()} report`,
              stage('Reporter', `Submit ${type} Report`), async () => {
                if (type === 'Identified') return submitFullIdentifiedReport(submissionPage, report, scenario.testId);
                const submitted = await new AnonymousReportFlow(submissionPage).submit(report, scenario.testId);
                expect(submitted.pin, 'Anonymous report should generate a PIN').toBeTruthy();
                return submitted;
              });
            logVerifiedReportCredentials(credentials.referenceNumber, credentials.pin,
              { role: 'System', action: 'Verify Report Submission', revealLocalAccessCode: true });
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
        });
    }
  });
}

addScenarios('Anonymous', [
  { name: 'platform reporting', testId: 'E2E-014', data: FullAnonymousReportData },
  { name: 'another reporting channel', testId: 'E2E-015', data: FullAnonymousAnotherChannelReportData },
  { name: 'first-time reporting', testId: 'E2E-016', data: FullAnonymousFirstTimeReportData },
  { name: 'platform reporting - not aware/no', testId: 'E2E-014-B', data: FullAnonymousReportData, noDetails: true },
  { name: 'another reporting channel - not aware/no', testId: 'E2E-015-B', data: FullAnonymousAnotherChannelReportData, noDetails: true },
  { name: 'first-time reporting - not aware/no', testId: 'E2E-016-B', data: FullAnonymousFirstTimeReportData, noDetails: true },
]);

addScenarios('Identified', [
  { name: 'platform reporting', testId: 'E2E-017', data: FullIdentifiedReportData },
  { name: 'another reporting channel', testId: 'E2E-018', data: FullIdentifiedAnotherChannelReportData },
  { name: 'first-time reporting', testId: 'E2E-019', data: FullIdentifiedFirstTimeReportData },
  { name: 'platform reporting - not aware/no', testId: 'E2E-017-B', data: FullIdentifiedReportData, noDetails: true },
  { name: 'another reporting channel - not aware/no', testId: 'E2E-018-B', data: FullIdentifiedAnotherChannelReportData, noDetails: true },
  { name: 'first-time reporting - not aware/no', testId: 'E2E-019-B', data: FullIdentifiedFirstTimeReportData, noDetails: true },
]);
