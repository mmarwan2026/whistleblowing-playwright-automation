import { randomUUID } from 'node:crypto';
import { expect, type Browser, type BrowserContext, type Page, type TestInfo } from '@playwright/test';
import { FullAnonymousReportData } from '../../data/e2e/FullAnonymousReportData';
import { AnonymousReportFlow } from '../public/AnonymousReportFlow';
import type { ReportData } from '../../models/public/ReportData';
import { InitialReviewFlow } from './InitialReviewFlow';
import { LoginPage } from '../../pages/staff/LoginPage';
import type { AssignedAapaCase } from './leadAapaPreparation';
import { loggedWorkflowStep, logVerifiedReportCredentials } from '../../utils/workflowLogger';

export type FreshPublicCase = {
  referenceNumber: string;
  accessCode?: string;
  submittedDescription?: string;
};

export type InitialReviewReadyCase = FreshPublicCase & {
  caseId: string;
  reviewedTitle: string;
  reviewedSummary: string;
  hodPage: Page;
  close: () => Promise<void>;
};

export type InitialReviewDraftHook = (details: {
  page: Page;
  caseId: string;
  referenceNumber: string;
  title: string;
  category: string;
  reopen: () => Promise<void>;
}) => Promise<void>;

const hodUsername = () => process.env.HOD_USERNAME || process.env.STAFF_USERNAME || process.env.HOD_EMAIL;
const hodPassword = () => process.env.HOD_USERNAME || !process.env.STAFF_USERNAME
  ? process.env.HOD_PASSWORD : process.env.STAFF_PASSWORD;
const leadUsername = () => process.env.LEAD_INVESTIGATOR_USERNAME;
const leadPassword = () => process.env.LEAD_INVESTIGATOR_PASSWORD;

function normalizePersonName(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, '');
}

async function logInAndOpenTasks(page: Page, username: string, password: string): Promise<void> {
  const login = new LoginPage(page);
  await login.open();
  await login.login(username, password);
  await page.getByText('My Workspace', { exact: true }).click();
  await page.getByText('My Tasks', { exact: true }).first().click();
  await expect(page.getByRole('heading', { name: 'My Tasks' })).toBeVisible();
}

async function openReferenceTask(page: Page, reference: string, fresh: boolean): Promise<string> {
  const panel = page.locator('[role="tabpanel"]:visible').last();
  await expect(panel).toBeVisible({ timeout: 60_000 });

  const taskTable = panel.locator('table:visible, [role="grid"]:visible').first();
  await expect(taskTable, 'Initial Review task list should be visible').toBeVisible({ timeout: 60_000 });

  await panel.getByPlaceholder('Search...', { exact: true }).fill(reference);
  const row = taskTable.getByRole('row').filter({ has: page.getByRole('cell', { name: reference, exact: true }) });
  await expect.poll(async () => {
    if (await row.count() === 1) return true;
    await panel.locator('button[title="Refresh data"]').click();
    return await row.count() === 1;
  }, { timeout: 300_000, intervals: [10_000, 20_000], message: `No Initial Review task found for ${reference}` }).toBe(true);
  await expect(row.getByRole('cell', { name: 'Initial Review', exact: true })).toBeVisible();
  await expect(row.getByRole('cell', {
    name: fresh ? 'New Allegation' : /^(New Allegation|Title & Summaries Pending)$/,
    exact: true,
  })).toBeVisible();
  const caseId = (await row.getByRole('cell').nth(1).innerText()).trim();
  expect(caseId).toMatch(/^\d{4}-\d+$/);
  await row.getByRole('button', { name: 'Open Task', exact: true }).click();
  return caseId;
}

export async function createFreshPublicReport(browser: Browser, testId: string): Promise<FreshPublicCase> {
  const submittedDescription = `Synthetic lead-assignment QA ${randomUUID()}`;
  const report: ReportData = {
    ...FullAnonymousReportData,
    reportDetails: { ...FullAnonymousReportData.reportDetails, incidentDescription: submittedDescription },
    individualsInvolved: {
      canIdentify: 'Yes' as const,
      individuals: [{
        fullName: 'Synthetic QA Person', jobTitle: 'Synthetic Specialist',
        companyName: 'Synthetic Test Company', roleInReportedMatter: 'Witness',
      }],
    },
    supportingDocuments: {
      hasSupportingDocuments: 'Yes' as const,
      filePaths: ['data/files/AI_Summary_Valid_PDF.pdf'],
      fileDescriptions: ['Synthetic supporting document for lead-assignment QA.'],
    },
  };
  let result: FreshPublicCase | undefined;
  await loggedWorkflowStep('Submit one fresh public report through the Reporter UI',
    { caseId: 'pending', role: 'Reporter', action: 'Submit Fresh Report' }, async () => {
      for (let attempt = 1; attempt <= 3; attempt++) {
        const context = await browser.newContext();
        let gatewayFailure: string | undefined;
        try {
          const page = await context.newPage();
          page.on('response', response => {
            if (response.status() === 502 && /\/portal\/v1\/(registration\/form|landing\/channels)(?:\?|$)/.test(response.url())) {
              gatewayFailure = `${response.status()} ${response.url()}`;
            }
          });
          const submission = await new AnonymousReportFlow(page).submit(report, testId);
          result = { referenceNumber: submission.referenceNumber, accessCode: submission.pin, submittedDescription };
          break;
        } catch (error) {
          // A failed form load can be retried. A submission failure cannot: it might create a second report.
          if (!gatewayFailure || !(error instanceof Error && error.stack?.includes('ReporterInfoStep.verifyLoaded'))) throw error;
          if (attempt === 3) throw new Error(`The public report form did not load after 3 attempts: ${gatewayFailure}`, { cause: error });
        } finally {
          await context.close();
        }
        await new Promise(resolve => setTimeout(resolve, attempt * 2_000));
      }
    });
  expect(result, 'A fresh report must be submitted exactly once').toBeDefined();
  logVerifiedReportCredentials(result!.referenceNumber, result!.accessCode!,
    { role: 'System', action: 'Verify Report Submission', revealLocalAccessCode: true });
  return result!;
}

export async function prepareHodInitialReview(
  browser: Browser,
  report: FreshPublicCase,
  options: { fresh?: boolean; onInitialReviewDraft?: InitialReviewDraftHook } = {},
): Promise<InitialReviewReadyCase> {
  const username = hodUsername();
  const password = hodPassword();
  if (!username || !password) throw new Error('HoD credentials are required for Initial Review.');
  const context = await browser.newContext();
  try {
    const page = await context.newPage();
    await logInAndOpenTasks(page, username, password);
    let caseId: string;
    caseId = await loggedWorkflowStep('Open the matching HoD Initial Review task',
      { caseId: () => caseId, role: 'HoD', action: 'Open Initial Review' },
      () => openReferenceTask(page, report.referenceNumber, options.fresh ?? true));
    const flow = new InitialReviewFlow(page);
    const task = flow.initialReview.taskContainer;
    const reviewedTitle = `Synthetic lead-assignment review ${report.referenceNumber}`;
    let reviewedSummary = '';
    await loggedWorkflowStep('Review allegation details and complete Initial Review',
      { caseId, role: 'HoD', action: 'Complete Initial Review' }, async () => {
        await expect(task.getByText('Update Initial Review', { exact: true })).toBeVisible({ timeout: 30_000 });
        await expect(page.getByText(/Loading task details/)).toBeHidden({ timeout: 60_000 });
        await expect(task).toContainText(caseId);
        if (report.submittedDescription) {
          await expect(task.getByText(report.submittedDescription, { exact: false })).toBeVisible();
        }
        const title = task.locator('[data-uda-name="revisedincidenttitle"] input');
        await expect(task.locator('.help-uda-loading:visible')).toHaveCount(0, { timeout: 60_000 });
        await expect(async () => {
          if (!(await title.isVisible())) await task.getByRole('button', { name: 'Allegation Overview', exact: true }).click();
          await expect(title).toBeVisible({ timeout: 5_000 });
        }).toPass({ timeout: 60_000, intervals: [1_000, 2_000] });
        const summaryField = task.getByRole('textbox', { name: 'Allegation Summary', exact: true });
        await expect(summaryField).toBeVisible();
        reviewedSummary = (await summaryField.inputValue()).trim();
        expect(reviewedSummary.length, 'HoD must review a populated allegation summary').toBeGreaterThan(20);
        const category = task.locator('[data-uda-name="revisedsubcateg"] [role="combobox"]:visible');
        await expect(async () => {
          if (!(await category.isVisible())) await task.getByRole('button', { name: 'Allegation Overview', exact: true }).click();
          await expect(category).toBeVisible({ timeout: 5_000 });
        }).toPass({ timeout: 60_000, intervals: [1_000, 2_000] });
        await expect.poll(async () => {
          try { await category.click({ timeout: 5_000 }); return true; } catch { return false; }
        }, { timeout: 60_000, intervals: [1_000, 2_000] }).toBe(true);
        const option = page.locator('.aura-dropdown-option').filter({ hasText: 'Conflict of interest - Commercial' });
        await expect.poll(async () => {
          if (await option.count()) return true;
          try { await category.click({ timeout: 5_000 }); } catch { /* The selector may rerender. */ }
          return false;
        }, { timeout: 60_000, intervals: [1_000, 2_000] }).toBe(true);
        await expect(option).toHaveText('Conflict of interest - Commercial');
        await option.click();
        await expect(category).toHaveText('Conflict of interest - Commercial');
        await title.fill(reviewedTitle);
        await title.blur();
        await expect(title).toHaveValue(reviewedTitle);
        if (options.onInitialReviewDraft) {
          await options.onInitialReviewDraft({
            page, caseId, referenceNumber: report.referenceNumber, title: reviewedTitle,
            category: 'Conflict of interest - Commercial',
            reopen: async () => {
              const reopenedCase = await openReferenceTask(page, report.referenceNumber, false);
              expect(reopenedCase).toBe(caseId);
              await expect(task.getByText('Update Initial Review', { exact: true })).toBeVisible();
              await expect(task.locator('.help-uda-loading:visible')).toHaveCount(0, { timeout: 60_000 });
            },
          });
        }
        await task.getByRole('button', { name: 'Complete Task', exact: true }).click();
        await expect(page.getByText('Initial Review Submission', { exact: true })).toBeVisible();
        const submission = flow.initialReviewSubmission;
        await expect(submission.taskContainer.locator('.help-uda-loading:visible')).toHaveCount(0, { timeout: 60_000 });
        const reviewed = submission.taskContainer.getByRole('checkbox', { name: 'Title and Summaries Reviewed', exact: true });
        await expect(reviewed).toBeEnabled({ timeout: 30_000 });
        await reviewed.check();
        await expect(reviewed).toBeChecked();
        await submission.taskContainer.getByRole('button', { name: 'Continue To Assignment', exact: true }).click();
        await expect(submission.submissionActionSelect).toBeVisible();
        await expect(submission.submissionActionSelect).toBeEnabled();
      });
    return { ...report, caseId, reviewedTitle, reviewedSummary, hodPage: page, close: () => context.close() };
  } catch (error) {
    await context.close();
    throw error;
  }
}

export async function assignLeadInvestigator(browser: Browser, ready: InitialReviewReadyCase): Promise<string> {
  const username = leadUsername();
  const password = leadPassword();
  if (!username || !password) throw new Error('Lead investigator credentials are required for assignment.');
  const profileContext = await browser.newContext();
  let displayName: string;
  try {
    const profilePage = await profileContext.newPage();
    await logInAndOpenTasks(profilePage, username, password);
    displayName = (await profilePage.locator('button.topbar-select-trigger--profile span.text-sm.font-semibold.leading-tight').innerText()).trim();
    expect(displayName, 'Lead profile name must be visible').not.toBe('');
  } finally { await profileContext.close(); }
  await loggedWorkflowStep('Select and submit the Lead Investigator assignment',
    { caseId: ready.caseId, role: 'HoD', action: 'Submit Assignment' }, async () => {
      const submission = new InitialReviewFlow(ready.hodPage).initialReviewSubmission;
      await submission.selectSubmissionAction('Assign Lead Investigator');
      await submission.verifySelectedAction('Assign Lead Investigator');
      await submission.verifyLeadInvestigatorRequired();
      await expect.poll(async () => (await submission.getLeadInvestigatorOptions()).length).toBeGreaterThan(1);
      const matches = (await submission.getLeadInvestigatorOptions())
        .filter(name => normalizePersonName(name) === normalizePersonName(displayName));
      expect(matches, 'Configured Lead must match exactly one selectable member').toHaveLength(1);
      await submission.selectLeadInvestigator(matches[0]);
      await submission.verifySelectedLeadInvestigator(matches[0]);
      await submission.verifySubmitEnabled();
      await submission.submit();
      await expect(submission.taskContainer).toBeHidden();
      const panel = ready.hodPage.getByRole('tabpanel').filter({ visible: true });
      await panel.getByPlaceholder('Search...', { exact: true }).fill(ready.referenceNumber);
      const row = panel.getByRole('row')
        .filter({ has: ready.hodPage.getByRole('cell', { name: ready.referenceNumber, exact: true }) })
        .filter({ has: ready.hodPage.getByRole('cell', { name: 'Initial Review', exact: true }) });
      await expect(row, 'Assigned Initial Review must leave HoD active tasks').toHaveCount(0, { timeout: 30_000 });
    });
  return displayName;
}

export async function verifyLeadCaseReceipt(
  browser: Browser, ready: InitialReviewReadyCase, detailed = false,
): Promise<AssignedAapaCase> {
  const username = leadUsername();
  const password = leadPassword();
  if (!username || !password) throw new Error('Lead investigator credentials are required to verify receipt.');
  let context: BrowserContext | undefined;
  try {
    await loggedWorkflowStep('Verify the selected Lead received the matching AAPA Preparation task',
      { caseId: ready.caseId, role: 'Lead Investigator', action: 'Receive Assigned Case' }, async () => {
        await expect.poll(async () => {
          await context?.close();
          context = await browser.newContext();
          const page = await context.newPage();
          await logInAndOpenTasks(page, username, password);
          await expect(page.getByText('Loading tasks...', { exact: true })).toBeHidden();
          const panel = page.getByRole('tabpanel').filter({ visible: true });
          await expect(panel.getByRole('table')).toBeVisible({ timeout: 60_000 });
          await panel.getByPlaceholder('Search...', { exact: true }).fill(ready.referenceNumber);
          const row = panel.getByRole('row')
            .filter({ has: page.getByRole('cell', { name: ready.referenceNumber, exact: true }) })
            .filter({ has: page.getByRole('cell', { name: ready.caseId, exact: true }) });
          if (await row.count() !== 1) return false;
          await expect(row.getByRole('cell', { name: 'AAPA Preparation', exact: true })).toBeVisible();
          await expect(row.getByRole('cell', { name: /^(?:Not Initiated|Initiated)$/ })).toBeVisible();
          return true;
        }, { timeout: 300_000, intervals: [10_000, 15_000], message: `Lead has no active AAPA task for ${ready.caseId}` }).toBe(true);
        if (detailed) {
          const page = context!.pages()[0];
          const row = page.getByRole('tabpanel').filter({ visible: true }).getByRole('row')
            .filter({ has: page.getByRole('cell', { name: ready.referenceNumber, exact: true }) })
            .filter({ has: page.getByRole('cell', { name: ready.caseId, exact: true }) });
          await row.getByRole('button', { name: 'Open Task', exact: true }).click();
          const task = page.locator('.task-edit-dialog:visible');
          await expect(task.getByText('Update AAPA Preparation', { exact: true })).toBeVisible();
          await expect(task).toContainText(ready.caseId);
          await expect(task.locator('[data-uda-name="revisedincidenttitle"] input')).toHaveValue(ready.reviewedTitle);
          if (ready.submittedDescription) await expect(task.getByText(ready.submittedDescription, { exact: false })).toBeVisible();
          await task.getByRole('button', { name: 'Allegation Overview', exact: true }).click();
          await expect(task, 'Lead must receive the HoD-reviewed allegation summary').toContainText(ready.reviewedSummary);
        }
      });
    return { caseId: ready.caseId, referenceNumber: ready.referenceNumber, investigatorUsername: username };
  } finally { await context?.close(); }
}

export async function prepareAssignedLeadCase(
  browser: Browser, testInfo: TestInfo,
  options: { fresh?: boolean; detailedReceipt?: boolean; onInitialReviewDraft?: InitialReviewDraftHook } = {},
): Promise<AssignedAapaCase> {
  const report = options.fresh === false && process.env.E2E_RESUME_REFERENCE_NUMBER
    ? { referenceNumber: process.env.E2E_RESUME_REFERENCE_NUMBER }
    : await createFreshPublicReport(browser, 'E2E-012');
  const ready = await prepareHodInitialReview(browser, report,
    { fresh: options.fresh !== false, onInitialReviewDraft: options.onInitialReviewDraft });
  try {
    await assignLeadInvestigator(browser, ready);
    const assignment = await verifyLeadCaseReceipt(browser, ready, options.detailedReceipt);
    const handoff = testInfo.project.metadata.assignmentResultFile;
    if (typeof handoff === 'string') {
      const { mkdir, writeFile } = await import('node:fs/promises');
      const { dirname } = await import('node:path');
      await mkdir(dirname(handoff), { recursive: true });
      await writeFile(handoff, JSON.stringify(assignment), 'utf8');
    }
    return assignment;
  } finally { await ready.close(); }
}
