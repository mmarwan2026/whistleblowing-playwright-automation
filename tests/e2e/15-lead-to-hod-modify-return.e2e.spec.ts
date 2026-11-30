import { expect, type Locator, type Page } from '@playwright/test';

import { LoginPage } from '../../pages/staff/LoginPage';
import { test } from '../../fixtures/leadAapa.fixture';
import { runLeadAapaPreparation, selectDropdownOption, type AssignedAapaCase } from '../../flows/staff/leadAapaPreparation';
import { loggedWorkflowStep } from '../../utils/workflowLogger';

test.skip(({ browserName }) => browserName !== 'chromium', 'HOD workflow runs in Chromium');

async function readAllegationField(task: Locator, name: string, label: string): Promise<string> {
  const field = task.locator(`[data-uda-name="${name}"]`);
  await expect(field).toBeVisible();
  const input = field.locator('input, textarea').first();
  if (await input.count()) return input.inputValue();
  // Before Modify is selected, the title is rendered as read-only text.
  return (await field.innerText()).replace(new RegExp(`^${label}\\s*\\*?\\s*`, 'i'), '').trim();
}

async function readAllegationOverview(task: Locator): Promise<Record<string, string>> {
  await task.getByRole('button', { name: 'Allegation Overview', exact: true }).click();
  const title = await readAllegationField(task, 'revisedincidenttitle', 'Allegation Title');

  // AI summaries are never edited or compared against captured text. Only a
  // New Allegation requires checking that the generated values are populated.
  const newAllegation = task.getByText(/^New Allegation$/i).filter({ visible: true });
  if (await newAllegation.count() > 0) {
    for (const [name, label] of [['detailedsummary', 'Allegation Summary'], ['executivesummary', 'Executive Summary']]) {
      await expect.poll(() => readAllegationField(task, name, label), {
        timeout: 30_000, message: `New Allegation must have a populated ${label}`,
      }).toMatch(/\S/);
    }
  }
  return { revisedincidenttitle: title };
}

async function openTasks(page: Page, username: string, password: string): Promise<void> {
  const login = new LoginPage(page);
  await login.open();
  await login.login(username, password);
  await expect(page.locator('input[type="password"]')).toBeHidden({ timeout: 30_000 });
  await page.getByText('My Workspace', { exact: true }).click();
  await page.getByText('My Tasks', { exact: true }).first().click();
  await expect(page.getByRole('heading', { name: 'My Tasks', exact: true })).toBeVisible();
}

async function openCaseTask(page: Page, assignment: AssignedAapaCase, taskName: string): Promise<void> {
  const panel = page.getByRole('tabpanel').filter({ visible: true });
  await panel.getByPlaceholder('Search...', { exact: true }).fill(assignment.referenceNumber);
  const row = panel.getByRole('row')
    .filter({ has: page.getByRole('cell', { name: assignment.referenceNumber, exact: true }) })
    .filter({ has: page.getByRole('cell', { name: assignment.caseId, exact: true }) })
    .filter({ has: page.getByRole('cell', { name: taskName, exact: true }) });
  await expect(async () => {
    await panel.getByRole('button', { name: 'Refresh data', exact: true }).click();
    await expect(row).toHaveCount(1, { timeout: 5_000 });
    await expect(row).not.toContainText(/Completed|Done/i);
  }).toPass({ timeout: 120_000, intervals: [5_000, 10_000] });
  await row.getByRole('button', { name: 'Open Task', exact: true }).click();
  await expect(page.locator('.task-edit-dialog:visible')).toBeVisible();
  await expect(page.locator('.task-edit-dialog:visible .help-uda-loading:visible'))
    .toHaveCount(0, { timeout: 60_000 });
}

test('Lead submits AAPA, HOD modifies it and returns it for revision @e2e @staff @aapa @hod', async ({ context, browser, leadCase: assignment }, testInfo) => {
  const handoff = testInfo.project.metadata.assignmentResultFile;
  // This repository's STAFF_* compatibility pair is the department-head account.
  // An explicit HOD_USERNAME opts into the dedicated HOD_* credential pair.
  const hodUsername = process.env.HOD_USERNAME || process.env.STAFF_USERNAME || process.env.HOD_EMAIL;
  const hodPassword = process.env.HOD_USERNAME || !process.env.STAFF_USERNAME
    ? process.env.HOD_PASSWORD : process.env.STAFF_PASSWORD;
  const leadUsername = process.env.LEAD_INVESTIGATOR_USERNAME;
  const leadPassword = process.env.LEAD_INVESTIGATOR_PASSWORD;
  if (!hodUsername || !hodPassword || !leadUsername || !leadPassword) {
    throw new Error('A complete HOD or department-head STAFF credential pair and lead investigator credentials are required.');
  }
  const page = await context.newPage();

  await test.step('Lead prepares and submits AAPA for HOD review', async () => {
    if (typeof handoff === 'string' && process.env.E2E_HOD_MODIFY_RESUME === 'true') {
      testInfo.annotations.push({ type: 'resume', description: 'Lead submission already completed; continue the exact assigned case at HOD review.' });
    } else {
      await runLeadAapaPreparation(page, testInfo, assignment);
    }
  });

  let originalAllegation: Record<string, string>;
  let expectedAllegation: Record<string, string>;
  const updatedPriorityReason = `Synthetic HOD modification for ${assignment.caseId}: high priority pending supplier approval and witness corroboration.`;
  const rationale = `Synthetic HOD return for ${assignment.caseId}: update the evidence sources and audit scope as requested.`;
  const reviewComments = `Synthetic HOD revision required for ${assignment.caseId}: verify the modified assessment and resubmit to HOD.`;
  const hodContext = await browser.newContext({ viewport: { width: 1680, height: 1400 } });
  try {
    const hodPage = await hodContext.newPage();
    const task = hodPage.locator('.task-edit-dialog:visible');
    await loggedWorkflowStep('HOD receives the lead submission in Review AAPA',
      { caseId: assignment.caseId, role: 'HoD', action: 'Receive AAPA for Review' }, async () => {
      await openTasks(hodPage, hodUsername, hodPassword);
      await openCaseTask(hodPage, assignment, 'Review AAPA');
      originalAllegation = await readAllegationOverview(task);
      expectedAllegation = { ...originalAllegation };
      await task.getByRole('button', { name: 'AAPA form', exact: true }).click();
      await expect(task.locator('[data-uda-name="assessedpriority"]')).toContainText('Medium');
    });

    await loggedWorkflowStep('HOD selects Modify and updates AAPA only, preserving the AI allegation summaries',
      { caseId: assignment.caseId, role: 'HoD', action: 'Modify AAPA assessment' }, async () => {
      const modify = task.getByRole('checkbox', { name: /modify/i });
      await expect(modify, 'HOD must expose a single Modify checkbox').toHaveCount(1);
      await expect(async () => {
        await modify.check({ timeout: 5_000 });
        await expect(modify).toBeChecked({ timeout: 3_000 });
        await expect(task.locator('[data-uda-name="assessedpriority"] [role="combobox"]:visible'))
          .toBeEnabled({ timeout: 3_000 });
      }).toPass({ timeout: 45_000, intervals: [1_000, 2_000] });
      await test.step('Add an allegation title only if empty', async () => {
        await task.getByRole('button', { name: 'Allegation Overview', exact: true }).click();
        const title = task.locator('[data-uda-name="revisedincidenttitle"] input');
        await expect(title).toBeVisible();
        if (!(await title.inputValue()).trim()) {
          const fallbackTitle = `Synthetic QA assessment for ${assignment.caseId}`;
          await expect(title).toBeEditable();
          await title.fill(fallbackTitle);
          await title.blur();
          await expect(title).toHaveValue(fallbackTitle);
          expectedAllegation.revisedincidenttitle = fallbackTitle;
        } else {
          await expect(title, 'An existing allegation title must not be overwritten')
            .toHaveValue(originalAllegation.revisedincidenttitle);
        }
        await task.getByRole('button', { name: 'AAPA form', exact: true }).click();
      });
      // The application resets Modify when changing sections; re-enable AAPA
      // editing after the read-only allegation overview check.
      await expect(async () => {
        await modify.check({ timeout: 5_000 });
        await expect(modify).toBeChecked({ timeout: 3_000 });
        await expect(task.locator('[data-uda-name="assessedpriority"] [role="combobox"]:visible'))
          .toBeVisible({ timeout: 3_000 });
      }).toPass({ timeout: 45_000, intervals: [1_000, 2_000] });
      await selectDropdownOption(hodPage, 'assessedpriority', 'High');
      const priorityReason = task.locator('[data-uda-name="prioritychangereason"] textarea');
      await priorityReason.fill(updatedPriorityReason);
      await priorityReason.blur();
      await expect(priorityReason).toHaveValue(updatedPriorityReason);
      const comments = task.getByRole('textbox', { name: 'Rationale / Comments', exact: true });
      await expect(comments).toBeEditable();
      await comments.fill(rationale);
      await comments.blur();
      await expect(comments).toHaveValue(rationale);
      const review = task.locator('[data-uda-name="reviewcomments"] iframe').contentFrame().locator('body');
      await expect(review).toBeEditable();
      await expect(async () => {
        await review.fill(reviewComments);
        await review.press('End');
        await review.press('Space');
        await review.press('Backspace');
        await review.blur();
        await expect(review).toContainText(reviewComments, { timeout: 3_000 });
      }).toPass({ timeout: 30_000, intervals: [1_000, 2_000] });
      // Switching sections here resets Modify and can discard unsaved comments.
      await expect(task.locator('[data-uda-name="prioritychangereason"] textarea'))
        .toHaveValue(updatedPriorityReason);
      await testInfo.attach('HOD modified assessment', { body: await hodPage.screenshot({ fullPage: true }), contentType: 'image/png' });
    });

    await loggedWorkflowStep('HOD completes the task and submits Return For Revision',
      { caseId: assignment.caseId, role: 'HoD', action: 'Return AAPA to Lead' }, async () => {
      await task.getByRole('button', { name: 'Complete Task', exact: true }).click();
      await expect(task.getByRole('heading', { name: /Review AAPA Submission|AAPA Review Submission/i }))
        .toBeVisible({ timeout: 30_000 });
      const action = task.getByRole('combobox', { name: /Submission Action/i });
      await action.selectOption({ label: 'Return For Revision' });
      await expect(action.locator('option:checked')).toHaveText('Return For Revision');
      const submissionRationale = task.getByRole('textbox', { name: 'Rationale / Comments', exact: true });
      if (await submissionRationale.isVisible() && await submissionRationale.isEditable()) {
        await submissionRationale.fill(rationale);
        await submissionRationale.blur();
        await expect(submissionRationale).toHaveValue(rationale);
      }
      await task.getByRole('button', { name: 'Submit', exact: true }).click();
      await expect(task).toBeHidden({ timeout: 30_000 });
    });

    await loggedWorkflowStep('Lead receives the returned task with the HOD modifications',
      { caseId: assignment.caseId, role: 'Lead Investigator', action: 'Receive HoD modifications' }, async () => {
      const returnedContext = await browser.newContext({ viewport: { width: 1680, height: 1400 } });
      try {
        const returnedPage = await returnedContext.newPage();
        await openTasks(returnedPage, leadUsername, leadPassword);
        await openCaseTask(returnedPage, assignment, 'AAPA Returned For Revision');
        const returnedTask = returnedPage.locator('.task-edit-dialog:visible');
        expect(await readAllegationOverview(returnedTask), 'Returned allegation must retain the expected title')
          .toEqual(expectedAllegation);
        await returnedTask.getByRole('button', { name: 'AAPA form', exact: true }).click();
        await expect(returnedTask.locator('[data-uda-name="assessedpriority"]')).toContainText('High');
        await expect(returnedTask.locator('[data-uda-name="prioritychangereason"] textarea')).toHaveValue(updatedPriorityReason);
        // This editor is a fresh input for the lead. The HOD's submitted
        // rationale appears in the returned task's Comments History.
        await expect(returnedTask.locator('[data-uda-name="commentshistory"]'),
          'HOD revision rationale must reach the lead').toContainText(rationale);
        await testInfo.attach('Lead received HOD modifications', { body: await returnedPage.screenshot({ fullPage: true }), contentType: 'image/png' });
      } finally {
        await returnedContext.close();
      }
    });
  } finally {
    await hodContext.close();
  }
});
