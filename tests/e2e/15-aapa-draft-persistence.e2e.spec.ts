import { expect, test } from '@playwright/test';
import { assignLeadAapaCase } from '../../flows/staff/leadAapaAssignment';
import {
  ASSIGNMENT_RATIONALE,
  PRIORITY_CRITERIA,
  REVIEW_COMMENTS,
  SPECIAL_CIRCUMSTANCES,
  leadAapaDraftValues,
  openAssessmentSection,
  openWorkspaceTask,
  runLeadAapaPreparation,
  submitSavedLeadAapa,
} from '../../flows/staff/leadAapaPreparation';
import { runHodAapaReview } from '../../flows/staff/hodAapaScenario';
import { verifyGroupChiefDraftPersistence } from '../../flows/staff/groupChiefAapaDraft';
import { loggedWorkflowStep } from '../../utils/workflowLogger';

test.skip(({ browserName }) => browserName !== 'chromium', 'AAPA workflow runs in Chromium');

test('Three AAPA drafts persist across one Reporter-to-Group-Chief case @e2e @staff @aapa @slow',
  async ({ browser }, testInfo) => {
    test.setTimeout(1_800_000);
    const assignment = await assignLeadAapaCase(browser, testInfo, {
      freshCase: true,
      onInitialReviewDraft: async ({ page, caseId, title, category, reopen }) => {
        await test.step('Checkpoint 1: HoD New Allegation draft persistence', async () => {
          const task = page.locator('.task-edit-dialog:visible');
          const titleField = task.locator('[data-uda-name="revisedincidenttitle"] input');
          const categoryField = task.locator('[data-uda-name="revisedsubcateg"] [role="combobox"]:visible');
          const expected = { title: await titleField.inputValue(), category: (await categoryField.innerText()).trim() };
          expect(expected.title).toBe(title);
          expect(expected.category).toBe(category);

          await loggedWorkflowStep('Save the HoD Initial Review draft',
            { caseId, role: 'HoD', action: 'Save Initial Review Draft' }, async () => {
              await expect(task.getByRole('button', { name: 'Save as Draft', exact: true })).toBeEnabled();
              await task.getByRole('button', { name: 'Save as Draft', exact: true }).click();
              await expect(task).toBeHidden({ timeout: 30_000 });
            });

          await loggedWorkflowStep('Reopen the same New Allegation task',
            { caseId, role: 'HoD', action: 'Reopen Initial Review Draft' }, reopen);

          await loggedWorkflowStep('Verify saved Initial Review fields before continuing',
            { caseId, role: 'HoD', action: 'Verify Initial Review Draft' }, async () => {
              await expect(task.getByText('Update Initial Review', { exact: true })).toBeVisible();
              await expect(titleField).toHaveValue(expected.title);
              await expect(categoryField).toHaveText(expected.category);
            });
        });
      },
    });
    testInfo.annotations.push({ type: 'case', description: assignment.caseId });
    testInfo.annotations.push({ type: 'reference', description: assignment.referenceNumber });

    const leadContext = await browser.newContext();
    try {
      const page = await leadContext.newPage();
      await test.step('Checkpoint 2: Lead AAPA Preparation draft persistence', async () => {
        const expected = leadAapaDraftValues(assignment.caseId);
        await runLeadAapaPreparation(page, testInfo, assignment, { draftOnly: true });

        await loggedWorkflowStep('Reopen the same active AAPA Preparation task',
          { caseId: assignment.caseId, role: 'Lead Investigator', action: 'Reopen AAPA Draft' }, async () => {
            await openWorkspaceTask(page, assignment.caseId);
          });

        await loggedWorkflowStep('Strictly verify saved assessment details and case values without editing',
          { caseId: assignment.caseId, role: 'Lead Investigator', action: 'Verify Saved Assessment Details' }, async () => {
            await openAssessmentSection(page, 'Overview');
            const task = page.locator('.task-edit-dialog:visible');
            await expect(task.locator('[data-uda-name="revisedincidenttitle"] input')).toHaveValue(expected.incidentTitle);
            await expect(task.locator('[data-uda-name="revisedsubcateg"] [role="combobox"]:visible')).toHaveText(expected.category);

            await openAssessmentSection(page, 'Priority & Risk');
            await expect(task.locator('[data-uda-name="assessmentdetails"] iframe').contentFrame().locator('body'))
              .toContainText(expected.assessmentDetails);
            await expect(task.getByRole('textbox', { name: /^Rationale(?:required|\s|\*)*$/i }))
              .toHaveValue(ASSIGNMENT_RATIONALE);
            await expect(task.getByRole('textbox', { name: 'Rationale / Comments', exact: true }))
              .toHaveValue(REVIEW_COMMENTS);
            await expect(task.locator('[data-uda-name="investigationtype"] [role="combobox"]:visible'))
              .toContainText('Special Audit');
            const assignee = task.getByRole('combobox', { name: /SA Assignee/i });
            await expect(assignee).toHaveCount(1);
            if (await assignee.evaluate(element => element.tagName === 'SELECT')) {
              await expect(assignee.locator('option:checked')).toHaveText('Internal Audit User');
            } else {
              await expect(assignee).toContainText('Internal Audit User');
            }
          });

        await loggedWorkflowStep('Strictly verify saved criteria, circumstances, and selected priority without editing',
          { caseId: assignment.caseId, role: 'Lead Investigator', action: 'Verify Saved Priority Values' }, async () => {
            const task = page.locator('.task-edit-dialog:visible');
            await openAssessmentSection(page, 'Priority & Risk');
            for (const criterion of PRIORITY_CRITERIA) {
              const row = task.getByText(criterion, { exact: true }).locator('xpath=ancestor::tr[1]');
              await expect(row.getByRole('checkbox', { name: 'Medium', exact: true })).toHaveAttribute('aria-checked', 'true');
              await expect(row.locator('[role="checkbox"][aria-checked="true"]')).toHaveCount(1);
            }
            for (const circumstance of SPECIAL_CIRCUMSTANCES) {
              const row = task.getByText(circumstance.label, { exact: true }).locator('xpath=ancestor::tr[1]');
              await expect(row.getByRole('checkbox', { name: 'Select', exact: true })).toHaveAttribute('aria-checked', 'true');
            }
            await expect(task.locator('[data-uda-name="assessedpriority"] [role="combobox"]:visible')).toHaveText('Medium');
            await expect(task.locator('[data-uda-name="prioritychangereason"] textarea')).toHaveValue(expected.priorityReason);
          });
      });

      await submitSavedLeadAapa(page, testInfo, assignment);
    } finally {
      await leadContext.close();
    }

    const hodContext = await browser.newContext();
    try {
      await runHodAapaReview(await hodContext.newPage(), browser, testInfo, assignment,
        { branch: 'approval', action: 'Submit For Approval' });
    } finally {
      await hodContext.close();
    }

    const groupChiefContext = await browser.newContext();
    try {
      await test.step('Checkpoint 3: Group Chief Level 2 Review draft persistence', async () => {
        await verifyGroupChiefDraftPersistence(groupChiefContext, testInfo, assignment);
      });
    } finally {
      await groupChiefContext.close();
    }
  });
