import { randomUUID } from 'node:crypto';
import { expect, type Browser, type Page } from '@playwright/test';
import { FullAnonymousReportData } from '../../data/e2e/FullAnonymousReportData';
import { FullIdentifiedReportData } from '../../data/e2e/FullIdentifiedReportData';
import { FollowUpFlow } from './FollowUpFlow';
import { submitAndValidate } from '../../helpers/public/submitReportAssertions';
import type { ReportData } from '../../models/public/ReportData';
import type { FollowUpCredentials } from '../../models/public/FollowUpCredentials';
import { ReportingNoticePage } from '../../pages/public/ReportingNoticePage';
import { SubmitReportPage } from '../../pages/public/submit-report/SubmitReportPage';
import { loggedWorkflowStep, logVerifiedReportCredentials } from '../../utils/workflowLogger';

export type ReporterType = 'Anonymous' | 'Identified';

const stage = (role: 'Reporter' | 'System', action: string) =>
  ({ caseId: () => undefined, role, action });

async function submitReport(page: Page, report: ReportData, testId: string): Promise<FollowUpCredentials> {
  const submit = new SubmitReportPage(page);
  const notice = new ReportingNoticePage(page);
  await submit.open();
  await notice.verifyLoaded();
  await notice.next();
  await submit.reporterInfo.verifyLoaded();
  await submit.reporterInfo.fill(report.reporter);
  await submit.reporterInfo.next();
  await submit.reportDetails.verifyLoaded();
  await submit.reportDetails.fill(report.reportDetails);
  await submit.reportDetails.next();
  await submit.individualsInvolved.verifyLoaded();
  await submit.individualsInvolved.fill(report.individualsInvolved);
  await submit.individualsInvolved.next();
  await submit.entitiesInvolved.verifyLoaded();
  await submit.entitiesInvolved.fill(report.entitiesInvolved);
  await submit.entitiesInvolved.next();
  await submit.previousReporting.verifyLoaded();
  await submit.previousReporting.fill(report.previousReporting);
  await submit.previousReporting.next();
  await submit.supportingDocuments.verifyLoaded();
  await submit.supportingDocuments.fill(report.supportingDocuments);
  await submit.supportingDocuments.next();
  await submit.declarationAndConsent.verifyLoaded();
  await submit.declarationAndConsent.acceptAcknowledgement();
  await submit.declarationAndConsent.verifyAcknowledgementChecked();
  const result = await submitAndValidate(page, submit, testId);
  return { referenceNumber: result.reference, pin: result.pin };
}

export async function createFreshFollowUpReport(browser: Browser, type: ReporterType): Promise<FollowUpCredentials> {
  const runId = randomUUID();
  const report: ReportData = type === 'Anonymous'
    ? structuredClone(FullAnonymousReportData)
    : { ...structuredClone(FullIdentifiedReportData), declarationAndConsent: { acknowledged: true } };
  report.reportDetails.incidentDescription += ` Synthetic follow-up QA ${runId}.`;
  if (type === 'Identified') report.reporter.emailAddress = `follow-up-${runId}@example.test`;

  const context = await browser.newContext();
  try {
    const page = await context.newPage();
    const credentials = await loggedWorkflowStep(`Smart setup: submit one fresh ${type.toLowerCase()} report`,
      stage('Reporter', `Submit ${type} Report`),
      () => submitReport(page, report, `E2E-010-${type}`));
    logVerifiedReportCredentials(credentials.referenceNumber, credentials.pin,
      { role: 'System', action: 'Verify Report Submission', revealLocalAccessCode: true });
    return credentials;
  } finally {
    await context.close();
  }
}

async function openConversation(page: Page, credentials: FollowUpCredentials): Promise<FollowUpFlow> {
  const followUp = new FollowUpFlow(page);
  await followUp.accessCase(credentials);
  await page.getByRole('button', { name: 'Mailbox', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Secure Mailbox', exact: true })).toBeVisible();
  await followUp.casePage.expectReferenceNumber(credentials.referenceNumber);
  return followUp;
}

export async function verifyFollowUpMessage(
  browser: Browser, credentials: FollowUpCredentials, type: ReporterType,
): Promise<void> {
  const message = `Synthetic ${type.toLowerCase()} follow-up message ${randomUUID()}`;
  const context = await browser.newContext();
  try {
    const page = await context.newPage();
    const followUp = await loggedWorkflowStep('Access the matching report and open its conversation',
      stage('Reporter', 'Open Follow-Up Conversation'), () => openConversation(page, credentials));
    await loggedWorkflowStep('Send one unique message through the Follow-Up UI',
      stage('Reporter', 'Send Follow-Up Message'), async () => {
        const [response] = await Promise.all([
          page.waitForResponse(response =>
            response.request().method() === 'POST' && response.url().endsWith('/portal/v1/case/message'),
          { timeout: 30_000 }),
          followUp.communicationPage.sendMessage({ text: message }),
        ]);
        expect(response.ok(), 'Follow-Up message submission should succeed').toBe(true);
      });
    await loggedWorkflowStep('Verify the exact message text appears once on this report',
      stage('System', 'Verify Message Content and Single Occurrence'), async () => {
        await followUp.casePage.expectReferenceNumber(credentials.referenceNumber);
        await followUp.communicationPage.expectMessage(message);
        await followUp.communicationPage.expectSingleReporterMessage(message);
      });
  } finally {
    await context.close();
  }

  const revisitContext = await browser.newContext();
  try {
    const page = await revisitContext.newPage();
    const followUp = await loggedWorkflowStep('Reopen the same report and its conversation',
      stage('Reporter', 'Reopen Follow-Up Conversation'),
      () => openConversation(page, credentials));
    await loggedWorkflowStep('Verify the same message persists exactly once',
      stage('System', 'Verify Message Persistence'), async () => {
        await followUp.casePage.expectReferenceNumber(credentials.referenceNumber);
        await followUp.communicationPage.expectMessage(message);
        await followUp.communicationPage.expectSingleReporterMessage(message);
      });
  } finally {
    await revisitContext.close();
  }
}
