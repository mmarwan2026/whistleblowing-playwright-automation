import { expect, type BrowserContext, type Page, type TestInfo } from '@playwright/test';
import { verifyGroupChiefAapaReceipt } from './groupChiefAapaScenario';
import { loggedWorkflowStep } from '../../utils/workflowLogger';

type DraftCase = { caseId: string; referenceNumber: string };

async function openAapaForm(page: Page): Promise<void> {
  const task = page.locator('.task-edit-dialog:visible');
  const fullDetails = task.getByRole('button', { name: 'full details', exact: true });
  const aapaForm = task.getByRole('button', { name: 'AAPA form', exact: true });
  await expect(fullDetails.or(aapaForm).first()).toBeVisible({ timeout: 30_000 });
  if (await fullDetails.isVisible()) await fullDetails.click();
  await aapaForm.click();
}

export async function verifyGroupChiefDraftPersistence(
  context: BrowserContext,
  testInfo: TestInfo,
  assignment: DraftCase,
): Promise<void> {
  const page = await context.newPage();
  const rationaleText = `Synthetic Group Chief draft review for ${assignment.caseId}: verify the assessment before making a decision.`;
  const reviewText = `Synthetic Group Chief draft comments for ${assignment.caseId}: review the evidence and proposed audit scope.`;

  await loggedWorkflowStep('Open the exact Group Chief AAPA review task',
    { caseId: assignment.caseId, role: 'Group Chief', action: 'Open AAPA Review Task' }, async () => {
      const row = await verifyGroupChiefAapaReceipt(page, testInfo, assignment);
      await expect(row.getByRole('cell', { name: 'Not Initiated', exact: true }),
        'New Level 2 Review task should start Not Initiated').toBeVisible();
      await row.getByRole('button', { name: 'Open Task', exact: true }).click();
      await expect(page.locator('.task-edit-dialog:visible')).toBeVisible();
    });

  await loggedWorkflowStep('Enter Group Chief review values without completing the task',
    { caseId: assignment.caseId, role: 'Group Chief', action: 'Complete AAPA Review Draft' }, async () => {
      const task = page.locator('.task-edit-dialog:visible');
      await openAapaForm(page);
      const rationale = task.getByRole('textbox', { name: 'Rationale / Comments', exact: true });
      await rationale.fill(rationaleText);
      await rationale.blur();
      await expect(rationale).toHaveValue(rationaleText);
      const editor = task.locator('[data-uda-name="reviewcomments"] iframe').contentFrame().locator('body');
      await expect(editor).toBeEditable();
      await editor.fill(reviewText);
      await editor.press('End');
      await editor.press('Space');
      await editor.press('Backspace');
      await editor.blur();
      await expect(editor).toHaveText(reviewText);
    });

  await loggedWorkflowStep('Save the Group Chief review draft through the UI',
    { caseId: assignment.caseId, role: 'Group Chief', action: 'Save AAPA Draft' }, async () => {
      const task = page.locator('.task-edit-dialog:visible');
      const save = task.getByRole('button', { name: 'Save as Draft', exact: true });
      await expect(save).toBeEnabled();
      const [response] = await Promise.all([
        page.waitForResponse(result => result.request().method() === 'POST' &&
          new URL(result.url()).pathname.endsWith('/toDo/updateTask'), { timeout: 30_000 }),
        save.click(),
      ]);
      expect(response.ok(), 'Group Chief Save as Draft request must succeed').toBe(true);
      await expect(task).toBeHidden({ timeout: 30_000 });
    });

  const reopenedPage = await context.newPage();
  await loggedWorkflowStep('Reopen the same active Level 2 Group Chief task',
    { caseId: assignment.caseId, role: 'Group Chief', action: 'Reopen AAPA Draft' }, async () => {
      const row = await verifyGroupChiefAapaReceipt(reopenedPage, testInfo, assignment);
      await row.getByRole('button', { name: 'Open Task', exact: true }).click();
      await expect(reopenedPage.locator('.task-edit-dialog:visible')).toBeVisible();
    });

  await loggedWorkflowStep('Verify saved Group Chief review values before making any edits',
    { caseId: assignment.caseId, role: 'Group Chief', action: 'Verify Saved Review Values' }, async () => {
      const task = reopenedPage.locator('.task-edit-dialog:visible');
      await openAapaForm(reopenedPage);
      await expect(task.getByRole('textbox', { name: 'Rationale / Comments', exact: true }))
        .toHaveValue(rationaleText);
      await expect(task.locator('[data-uda-name="reviewcomments"] iframe').contentFrame().locator('body'))
        .toHaveText(reviewText);
    });
}
