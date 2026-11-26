import { expect, type Browser, type Locator, type Page, type TestInfo } from '@playwright/test';
import { LoginPage } from '../../pages/staff/LoginPage';
import type { AssignedAapaCase } from './leadAapaPreparation';
import { loggedWorkflowStep } from '../../utils/workflowLogger';
import { verifyGroupChiefAapaReceipt } from './groupChiefAapaScenario';

export type HodReviewScenario =
  | { branch: 'approval'; action: 'Submit For Approval' }
  | { branch: 'return'; action: 'Return For Revision' };

type HodReviewCase = Pick<AssignedAapaCase, 'caseId' | 'referenceNumber'>;

/** Read-only receipt check shared by Test 10 and the HoD review scenarios. */
export async function verifyHodAapaReceipt(page: Page, testInfo: TestInfo, assignment: HodReviewCase): Promise<void> {
  const username = process.env.HOD_USERNAME || process.env.STAFF_USERNAME || process.env.HOD_EMAIL || 'dephead';
  const password = process.env.HOD_USERNAME || !process.env.STAFF_USERNAME
    ? process.env.HOD_PASSWORD : process.env.STAFF_PASSWORD;
  if (!password) throw new Error('HOD_PASSWORD is required for the dephead login.');
  await loggedWorkflowStep('Log in as HOD and find the submitted case in active tasks',
    { caseId: assignment.caseId, role: 'HoD', action: 'Receive AAPA for Review' }, async () => {
      const login = new LoginPage(page);
      await login.open();
      await login.login(username, password);
      await expect(page.locator('input[type="password"]'), 'HOD login must succeed before checking case arrival')
        .toBeHidden({ timeout: 30_000 });
      await page.getByText('My Workspace', { exact: true }).click();
      await page.getByText('My Tasks', { exact: true }).first().click();
      await expect(page.getByRole('heading', { name: 'My Tasks', exact: true })).toBeVisible();
      const panel = page.getByRole('tabpanel').filter({ visible: true });
      await panel.getByPlaceholder('Search...', { exact: true }).fill(assignment.referenceNumber);
      const row = panel.getByRole('row').filter({
        has: page.getByRole('cell', { name: assignment.referenceNumber, exact: true }),
      }).filter({ has: page.getByRole('cell', { name: assignment.caseId, exact: true }) });
      await expect(async () => {
        await panel.getByRole('button', { name: 'Refresh data', exact: true }).click();
        await expect(row).toHaveCount(1, { timeout: 10_000 });
        await expect(row).toContainText(/AAPA/i);
        await expect(row.getByRole('cell', { name: 'Review AAPA', exact: true })).toBeVisible();
        await expect(row.getByRole('cell', { name: 'Level 1 Review', exact: true })).toBeVisible();
        await expect(row).not.toContainText(/Completed|Done/i);
      }).toPass({ timeout: 120_000, intervals: [5_000, 10_000] });
      await testInfo.attach('HOD assigned task', { body: await row.innerText(), contentType: 'text/plain' });
      const assessmentResponse = page.waitForResponse(response =>
        /\/UDAs\/getPrimitiveColumnUdaValue\/1833\/\d+$/.test(new URL(response.url()).pathname),
      { timeout: 30_000 });
      await row.getByRole('button', { name: 'Open Task', exact: true }).click();
      const response = await assessmentResponse;
      expect(response.ok(), 'Assessment Details should load successfully').toBe(true);
      await response.finished();
      await testInfo.attach('Assessment Details server value', {
        body: JSON.stringify(await response.json(), null, 2), contentType: 'application/json',
      });
      await expect(page.locator('.task-edit-dialog:visible .help-uda-loading:visible')).toHaveCount(0, { timeout: 30_000 });
    });
}

async function expectDisplayed(field: Locator, expected: string): Promise<void> {
  await expect(field).toHaveCount(1);
  await expect(field).toBeVisible();
  // Bring lazy-rendered, read-only rich-text content into the dialog viewport.
  await field.scrollIntoViewIfNeeded();
  const iframe = field.locator('iframe');
  const select = field.locator('select');
  const input = field.locator('input:not([type="hidden"]), textarea');
  if (await field.locator('textarea[id^="tiny-react_"]').count() || await iframe.count()) {
    await expect(iframe).toHaveCount(1, { timeout: 30_000 });
    await iframe.scrollIntoViewIfNeeded();
    await expect.soft(iframe.contentFrame().locator('body'),
      'Read-only rich-text content should finish loading').toContainText(expected, { timeout: 30_000 });
  } else if (await select.count()) {
    await expect.soft(select.locator('option:checked')).toContainText(expected);
  } else if (await input.count()) {
    await expect.soft(input.first()).toHaveValue(expected);
  } else {
    await expect.soft(field).toContainText(expected);
  }
}

export async function runHodAapaReview(
  page: Page,
  browser: Browser,
  testInfo: TestInfo,
  assignment: HodReviewCase,
  scenario: HodReviewScenario,
): Promise<void> {
  await page.keyboard.press('Control+0');
  expect(assignment.caseId).toMatch(/^\d{4}-\d+$/);
  expect(assignment.referenceNumber).toMatch(/^[A-Za-z0-9]{4}(?:-[A-Za-z0-9]{4}){2}$/);

  // Allows verification to resume after a return was already submitted, without
  // attempting a second workflow mutation on the now-completed HOD task.
  const verifyReturnedOnly = scenario.branch === 'return' && process.env.E2E_HOD_VERIFY_RETURN_ONLY === 'true';
  if (!verifyReturnedOnly) {
  await verifyHodAapaReceipt(page, testInfo, assignment);

  await loggedWorkflowStep('Verify submitted AAPA values are already displayed without editing',
    { caseId: assignment.caseId, role: 'HoD', action: 'Review AAPA Assessment' }, async () => {
    const task = page.locator('.task-edit-dialog:visible');
    await expect(task).toBeVisible();
    await expect(task.getByText(assignment.caseId, { exact: true }).filter({ visible: true })).toBeVisible();
    await task.getByRole('button', { name: 'AAPA form', exact: true }).click();
    testInfo.annotations.push({ type: 'coverage', description: 'Assessment Details UI assertion intentionally skipped at user request; server value is retained as evidence.' });
    await expectDisplayed(task.locator('[data-uda-name="assessedpriority"]'), 'Medium');
    await expectDisplayed(task.locator('[data-uda-name="prioritychangereason"]'),
      'Synthetic QA: medium priority pending corroboration of the reported concern.');
    await expectDisplayed(task.locator('[data-uda-name="investigationtype"]'), 'Special Audit');
    await task.getByRole('button', { name: 'Allegation Overview', exact: true }).click();
    await expectDisplayed(task.locator('[data-uda-name="revisedincidenttitle"]'), `Synthetic QA assessment for ${assignment.caseId}`);
    await expectDisplayed(task.locator('[data-uda-name="revisedsubcateg"]'), 'Conflict of Interest – HR');
    await testInfo.attach('HOD AAPA displayed data', { body: await page.screenshot({ fullPage: true }), contentType: 'image/png' });
  });

  await loggedWorkflowStep('Fill HOD rationale and review comments, then Complete Task',
    { caseId: assignment.caseId, role: 'HoD', action: scenario.branch === 'approval' ? 'Submit AAPA to Group Chief' : 'Return AAPA to Lead' }, async () => {
    // Do not change workflow state if any of the preceding data checks failed.
    expect(testInfo.errors, 'Displayed case data must pass verification before completing review').toHaveLength(0);
    const task = page.locator('.task-edit-dialog:visible');
    await task.getByRole('button', { name: 'AAPA form', exact: true }).click();
    const rationale = task.getByRole('textbox', { name: 'Rationale / Comments', exact: true });
    const rationaleText = scenario.branch === 'return'
      ? `Synthetic HOD QA return for ${assignment.caseId}: revise the assessment to clarify evidence corroboration and the proposed audit scope.`
      : `Synthetic HOD QA review for ${assignment.caseId}: reviewed the assessment, selected priority and special-audit recommendation; submit for approval.`;
    await expect(rationale).toBeEditable();
    await rationale.fill(rationaleText);
    await rationale.blur();
    await expect(rationale).toHaveValue(rationaleText);

    const reviewField = task.locator('[data-uda-name="reviewcomments"]');
    await reviewField.scrollIntoViewIfNeeded();
    const reviewEditor = reviewField.locator('iframe').contentFrame().locator('body');
    const reviewText = scenario.branch === 'return'
      ? `Synthetic HOD revision comments for ${assignment.caseId}: document the evidence sources, planned witness interviews, and revised audit scope before resubmission.`
      : `Synthetic HOD review comments for ${assignment.caseId}: case information reviewed; evidence corroboration and documented follow-up are required.`;
    await expect(reviewEditor).toBeEditable();
    await reviewEditor.fill(reviewText);
    await reviewEditor.blur();
    await expect(reviewEditor).toContainText(reviewText);
    await testInfo.attach('HOD review comments before completion', {
      body: await page.screenshot({ fullPage: true }), contentType: 'image/png',
    });
    await task.getByRole('button', { name: 'Complete Task', exact: true }).click();
    await expect(task.getByRole('heading', { name: /Review AAPA Submission|AAPA Review Submission/i }))
      .toBeVisible({ timeout: 30_000 });
    const action = task.getByRole('combobox', { name: /Submission Action/i });
    await expect(action).toBeVisible({ timeout: 30_000 });
    await action.selectOption({ label: scenario.action });
    await expect(action.locator('option:checked')).toHaveText(scenario.action);
    await testInfo.attach(`HOD ${scenario.branch} before submission`, {
      body: await page.screenshot({ fullPage: true }), contentType: 'image/png',
    });
    const submit = task.getByRole('button', { name: 'Submit', exact: true });
    await expect(submit).toBeEnabled();
    await submit.click();
    await expect(task).toBeHidden({ timeout: 30_000 });
  });

  await loggedWorkflowStep(`Verify ${scenario.action} completed the HOD review`,
    { caseId: assignment.caseId, role: 'HoD', action: scenario.branch === 'approval'
      ? 'Verify AAPA Submission to Group Chief' : 'Verify AAPA Return to Lead' }, async () => {
    const panel = page.getByRole('tabpanel').filter({ visible: true });
    await panel.getByPlaceholder('Search...', { exact: true }).fill(assignment.referenceNumber);
    const reviewRow = panel.getByRole('row').filter({
      has: page.getByRole('cell', { name: assignment.referenceNumber, exact: true }),
    }).filter({ has: page.getByRole('cell', { name: 'Review AAPA', exact: true }) });
    await expect(async () => {
      await panel.getByRole('button', { name: 'Refresh data', exact: true }).click();
      await expect(reviewRow).toHaveCount(0, { timeout: 5_000 });
    }).toPass({ timeout: 90_000, intervals: [5_000, 10_000] });
    // The completed-task list may briefly show the row before its server refresh
    // removes it. The active-task disappearance above is the stable UI result.
  });
  }

  if (scenario.branch === 'approval') {
    await loggedWorkflowStep('Verify Group Chief received the exact AAPA case at Level 2 Review',
      { caseId: assignment.caseId, role: 'Group Chief', action: 'Receive AAPA for Review' }, async () => {
        const context = await browser.newContext();
        try {
          const groupChiefPage = await context.newPage();
          await verifyGroupChiefAapaReceipt(groupChiefPage, testInfo, assignment);
        } finally { await context.close(); }
      });
  }

  if (scenario.branch === 'return') {
    await loggedWorkflowStep('Verify the lead investigator received AAPA Returned For Revision at Level 1 Review',
      { caseId: assignment.caseId, role: 'Lead Investigator', action: 'Receive AAPA for Revision' }, async () => {
      const investigator = process.env.LEAD_INVESTIGATOR_USERNAME;
      const investigatorPassword = process.env.LEAD_INVESTIGATOR_PASSWORD;
      if (!investigator || !investigatorPassword) throw new Error('Lead investigator credentials are required to verify the returned task.');
      const context = await browser.newContext();
      try {
        const investigatorPage = await context.newPage();
        const login = new LoginPage(investigatorPage);
        await login.open();
        await login.login(investigator, investigatorPassword);
        await investigatorPage.getByText('My Workspace', { exact: true }).click();
        await investigatorPage.getByText('My Tasks', { exact: true }).first().click();
        const panel = investigatorPage.getByRole('tabpanel').filter({ visible: true });
        await panel.getByPlaceholder('Search...', { exact: true }).fill(assignment.referenceNumber);
        const row = panel.getByRole('row').filter({ has: investigatorPage.getByRole('cell', { name: assignment.referenceNumber, exact: true }) })
          .filter({ has: investigatorPage.getByRole('cell', { name: 'AAPA Returned For Revision', exact: true }) });
        await expect(async () => {
          await panel.getByRole('button', { name: 'Refresh data', exact: true }).click();
          await expect(row).toHaveCount(1, { timeout: 5_000 });
          await expect(row.getByRole('cell', { name: assignment.caseId, exact: true })).toBeVisible();
          await expect(row.getByRole('cell', { name: 'Level 1 Review', exact: true })).toBeVisible();
        }).toPass({ timeout: 90_000, intervals: [5_000, 10_000] });
        await testInfo.attach('Returned investigator task', { body: await row.innerText(), contentType: 'text/plain' });
      } finally { await context.close(); }
    });
  }
}
