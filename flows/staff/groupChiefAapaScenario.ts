import { expect, type Locator, type Browser, type Page, type TestInfo } from '@playwright/test';
import { LoginPage } from '../../pages/staff/LoginPage';
import type { AssignedAapaCase } from './leadAapaPreparation';
import { loggedWorkflowStep } from '../../utils/workflowLogger';

async function verifyField(field: Locator, value: string): Promise<void> {
  await expect.soft(field, 'Expected submitted field should be available to Group Chief').toHaveCount(1);
  if (await field.count() !== 1) return;
  await field.scrollIntoViewIfNeeded();
  await expect(field).toBeVisible();
  if (await field.locator('iframe, textarea[id^="tiny-react_"]').count()) {
    await expect.soft(field.locator('iframe').contentFrame().locator('body')).toContainText(value);
  } else if (await field.locator('select').count()) {
    await expect.soft(field.locator('select option:checked')).toContainText(value);
  } else if (await field.locator('input:not([type="hidden"]), textarea').count()) {
    await expect.soft(field.locator('input:not([type="hidden"]), textarea').first()).toHaveValue(value);
  } else {
    await expect.soft(field).toContainText(value);
  }
}

export async function verifyGroupChiefAapaReceipt(
  page: Page,
  testInfo: TestInfo,
  assignment: Pick<AssignedAapaCase, 'caseId' | 'referenceNumber'>,
): Promise<Locator> {
  const username = process.env.GROUP_CHIEF_USERNAME || 'groupchief';
  const password = process.env.GROUP_CHIEF_PASSWORD || process.env.GCIAO_PASSWORD;
  if (!password) throw new Error('GROUP_CHIEF_PASSWORD or GCIAO_PASSWORD is required.');
  const login = new LoginPage(page);
  await login.open();
  await page.keyboard.press('Control+0');
  await login.login(username, password);
  await expect(page.locator('input[type="password"]')).toBeHidden({ timeout: 30_000 });
  await page.getByText('My Workspace', { exact: true }).click();
  await page.getByText('My Tasks', { exact: true }).first().click();
  const panel = page.getByRole('tabpanel').filter({ visible: true });
  await expect(panel.getByRole('checkbox', { name: 'Show completed tasks', exact: true })).not.toBeChecked();
  await panel.getByPlaceholder('Search...', { exact: true }).fill(assignment.referenceNumber);
  const row = panel.getByRole('row').filter({ has: page.getByRole('cell', { name: assignment.referenceNumber, exact: true }) })
    .filter({ has: page.getByRole('cell', { name: assignment.caseId, exact: true }) });
  await expect(async () => {
    await panel.getByRole('button', { name: 'Refresh data', exact: true }).click();
    await expect(row).toHaveCount(1, { timeout: 5_000 });
    await expect(row).toContainText(/AAPA/i);
    await expect(row.getByRole('cell', { name: 'AAPA Review/ Decision', exact: true })).toBeVisible();
    await expect(row.getByRole('cell', { name: 'Level 2 Review', exact: true })).toBeVisible();
  }).toPass({ timeout: 120_000, intervals: [5_000, 10_000] });
  await testInfo.attach('Group Chief received task', { body: await row.innerText(), contentType: 'text/plain' });
  return row;
}

export type GroupChiefScenario =
  | { branch: 'approval'; action: 'Approved AAPA' }
  | { branch: 'return'; action: 'Return For Revision' };

export async function runGroupChiefAapaScenario(
  { page, browser }: { page: Page; browser: Browser },
  testInfo: TestInfo,
  assignment: Pick<AssignedAapaCase, 'caseId' | 'referenceNumber'>,
  scenario: GroupChiefScenario,
): Promise<void> {
  const password = process.env.GROUP_CHIEF_PASSWORD || process.env.GCIAO_PASSWORD;
  if (!password) throw new Error('GROUP_CHIEF_PASSWORD or GCIAO_PASSWORD is required.');
  expect(assignment.caseId).toMatch(/^\d{4}-\d+$/);
  expect(assignment.referenceNumber).toMatch(/^[A-Za-z0-9]{4}(?:-[A-Za-z0-9]{4}){2}$/);

  const verifyReturnedOnly = scenario.branch === 'return' && process.env.E2E_GROUP_CHIEF_VERIFY_RETURN_ONLY === 'true';
  if (verifyReturnedOnly) {
    testInfo.annotations.push({ type: 'resume', description: 'Verify the already-submitted Group Chief return without submitting a second decision.' });
  }
  if (!verifyReturnedOnly) {
  await loggedWorkflowStep('Log in as Group Chief and locate the exact active case',
    { caseId: assignment.caseId, role: 'Group Chief', action: 'Receive HoD AAPA submission' }, async () => {
    const row = await verifyGroupChiefAapaReceipt(page, testInfo, assignment);
    await row.getByRole('button', { name: 'Open Task', exact: true }).click();
  });

  await loggedWorkflowStep('Verify submitted values and HOD comments without modifying the case',
    { caseId: assignment.caseId, role: 'Group Chief', action: 'Review AAPA Assessment' }, async () => {
    const task = page.locator('.task-edit-dialog:visible');
    await expect(task).toBeVisible();
    await expect(task.getByText(assignment.caseId, { exact: true }).filter({ visible: true })).toBeVisible();
    await expect(task.locator('.help-uda-loading:visible')).toHaveCount(0, { timeout: 30_000 });
    await expect.soft(task).toContainText('Investigate');
    await expect.soft(task).toContainText('Special Audit');
    await expect.soft(task).toContainText('Internal Audit User');
    await expect.soft(task).toContainText('Synthetic QA: investigate the potential conflict of interest through a special audit of supplier decisions and supporting evidence.');
    const fullDetails = task.getByRole('button', { name: 'full details', exact: true });
    const aapaForm = task.getByRole('button', { name: 'AAPA form', exact: true });
    await expect(fullDetails.or(aapaForm).first()).toBeVisible({ timeout: 30_000 });
    if (await fullDetails.isVisible()) await fullDetails.click();
    await aapaForm.click();
    testInfo.annotations.push({ type: 'coverage', description: 'Assessment Details editor assertion intentionally skipped in line with the HOD test; rendering discrepancy remains unresolved.' });
    testInfo.annotations.push({ type: 'known-issue', description: 'Priority override and priority-change-reason assertions temporarily skipped at user request pending development fix: Group Chief displays Critical instead of Medium and hides the change reason.' });
    await verifyField(task.locator('[data-uda-name="investigationtype"]'), 'Special Audit');
    const hodRationale = `Synthetic HOD QA review for ${assignment.caseId}: reviewed the assessment, selected priority and special-audit recommendation; submit for approval.`;
    await expect.soft(task.locator('[data-uda-name="commentshistory"]')).toContainText(hodRationale);
    // The editable reviewcomments editor belongs to the current reviewer.
    // Verify the previous HOD's rationale in Comments History, not in this new input.
    await task.getByRole('button', { name: 'Allegation Overview', exact: true }).click();
    await verifyField(task.locator('[data-uda-name="revisedincidenttitle"]'), `Synthetic QA assessment for ${assignment.caseId}`);
    await verifyField(task.locator('[data-uda-name="revisedsubcateg"]'), 'Conflict of Interest – HR');
    await testInfo.attach('Group Chief displayed case data', { body: await page.screenshot({ fullPage: true }), contentType: 'image/png' });
  });

  await loggedWorkflowStep('Enter Group Chief review comments and complete the task',
    { caseId: assignment.caseId, role: 'Group Chief', action: scenario.branch === 'approval' ? 'Approve AAPA' : 'Return AAPA for Revision' }, async () => {
    expect(testInfo.errors, 'Non-skipped data assertions must pass before submission').toHaveLength(0);
    const task = page.locator('.task-edit-dialog:visible');
    await task.getByRole('button', { name: 'AAPA form', exact: true }).click();
    const rationale = task.getByRole('textbox', { name: 'Rationale / Comments', exact: true });
    const rationaleText = scenario.branch === 'return'
      ? `Synthetic Group Chief revision request for ${assignment.caseId}: clarify the evidence sources and special-audit scope before resubmitting.`
      : `Synthetic Group Chief approval for ${assignment.caseId}: reviewed and approved the proposed special audit and supporting case information.`;
    await expect(rationale).toBeEditable();
    await rationale.fill(rationaleText);
    await rationale.blur();
    await expect(rationale).toHaveValue(rationaleText);
    const editor = task.locator('[data-uda-name="reviewcomments"] iframe').contentFrame().locator('body');
    await expect(editor).toBeEditable();
    await editor.fill('');
    const reviewComments = scenario.branch === 'return'
      ? `Synthetic Group Chief return comments for ${assignment.caseId}: revise the evidence corroboration plan and document the audit scope before resubmission.`
      : `Synthetic Group Chief approval comments for ${assignment.caseId}: assessment and audit recommendation approved; document evidence corroboration and follow-up.`;
    await expect(async () => {
      await editor.fill(reviewComments);
      // Emit real key events for TinyMCE change handlers without typing the
      // entire comment against an iframe that may rerender mid-keystroke.
      await editor.press('End');
      await editor.press('Space');
      await editor.press('Backspace');
      await editor.blur();
      await expect(editor).toHaveText(reviewComments, { timeout: 3_000 });
    }).toPass({ timeout: 30_000, intervals: [1_000, 2_000] });
    await task.getByRole('button', { name: 'Complete Task', exact: true }).click();
    const action = task.getByRole('combobox', { name: /Submission Action/i });
    await expect(action).toBeVisible({ timeout: 30_000 });
    await action.selectOption({ label: scenario.action });
    await expect(action.locator('option:checked')).toHaveText(scenario.action);
    // Submission can rerender comment controls; keep the requested rationale populated.
    const submissionRationale = task.getByRole('textbox', { name: 'Rationale / Comments', exact: true });
    if (await submissionRationale.isVisible() && await submissionRationale.isEditable()) {
      await submissionRationale.fill(rationaleText);
      await submissionRationale.blur();
      await expect(submissionRationale).toHaveValue(rationaleText);
    }
    await testInfo.attach('Group Chief submission screen', { body: await page.screenshot({ fullPage: true }), contentType: 'image/png' });
    const submit = task.getByRole('button', { name: 'Submit', exact: true });
    await expect(submit).toBeEnabled();
    await submit.click();
    await expect(task).toBeHidden({ timeout: 30_000 });
  });

  await loggedWorkflowStep('Verify Group Chief decision task completed',
    { caseId: assignment.caseId, role: 'Group Chief', action: 'Verify Group Chief decision' }, async () => {
    const panel = page.getByRole('tabpanel').filter({ visible: true });
    await panel.getByPlaceholder('Search...', { exact: true }).fill(assignment.referenceNumber);
    const row = panel.getByRole('row').filter({ has: page.getByRole('cell', { name: assignment.referenceNumber, exact: true }) })
      .filter({ has: page.getByRole('cell', { name: 'AAPA Review/ Decision', exact: true }) });
    await expect(async () => {
      await panel.getByRole('button', { name: 'Refresh data', exact: true }).click();
      await expect(row).toHaveCount(0, { timeout: 5_000 });
    }).toPass({ timeout: 90_000, intervals: [5_000, 10_000] });
    // The completed-task list can drop the row on its next refresh. The
    // disappearance from active tasks is the stable post-submission check.
  });
  }

  if (scenario.branch === 'return') {
    await loggedWorkflowStep('Verify the lead investigator receives AAPA Returned For Revision at Level 2 Review',
      { caseId: assignment.caseId, role: 'Lead Investigator', action: 'Receive AAPA for Revision' }, async () => {
      const password = process.env.LEAD_INVESTIGATOR_PASSWORD;
      const username = process.env.LEAD_INVESTIGATOR_USERNAME;
      if (!username || !password) throw new Error('Lead investigator credentials are required to verify returned case ownership.');
      const context = await browser.newContext();
      try {
        const hodPage = await context.newPage();
        const login = new LoginPage(hodPage);
        await login.open();
        await login.login(username, password);
        await hodPage.getByText('My Workspace', { exact: true }).click();
        await hodPage.getByText('My Tasks', { exact: true }).first().click();
        const panel = hodPage.getByRole('tabpanel').filter({ visible: true });
        await panel.getByPlaceholder('Search...', { exact: true }).fill(assignment.referenceNumber);
        const row = panel.getByRole('row').filter({ has: hodPage.getByRole('cell', { name: assignment.referenceNumber, exact: true }) })
          .filter({ has: hodPage.getByRole('cell', { name: assignment.caseId, exact: true }) })
          .filter({ has: hodPage.getByRole('cell', { name: 'AAPA Returned For Revision', exact: true }) });
        await expect(async () => {
          await panel.getByRole('button', { name: 'Refresh data', exact: true }).click();
          await expect(row).toHaveCount(1, { timeout: 5_000 });
          await expect(row.getByRole('cell', { name: 'Level 2 Review', exact: true })).toBeVisible();
        }).toPass({ timeout: 90_000, intervals: [5_000, 10_000] });
        await testInfo.attach('Lead investigator received Group Chief revision request', { body: await row.innerText(), contentType: 'text/plain' });
      } finally { await context.close(); }
    });
  }
}
