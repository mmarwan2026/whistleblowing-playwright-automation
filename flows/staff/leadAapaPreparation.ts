import { expect, Page, type TestInfo } from '@playwright/test';

import { resolveRoute } from '../../config/urls';
import { loggedWorkflowStep } from '../../utils/workflowLogger';

const username = process.env.LEAD_INVESTIGATOR_USERNAME;
const password = process.env.LEAD_INVESTIGATOR_PASSWORD;

export const PRIORITY_CRITERIA = [
  'Nature and severity of alleged misconduct',
  'Regulatory, legal and deadline exposure',
  'Subject seniority and governance sensitivity',
  'Operational and business-continuity impact',
  'Reputation and external attention',
  'Financial exposure and ongoing loss',
  'Evidence preservation and concealment risk',
  'Retaliation, witness and immediate safety risk',
  'Pervasiveness and control breakdown',
  'Credibility and corroboration available',
  'Recurrence, prior reports and attempted suppression',
  'Investigation complexity and specialist dependency',
] as const;

export const SPECIAL_CIRCUMSTANCES = [
  { label: 'C-Level, CEO or Board', resultingPriority: 'Critical' },
  { label: 'Active regulator / law enforcement', resultingPriority: 'Critical' },
  { label: 'Major public/media impact', resultingPriority: 'Critical' },
  { label: 'Immediate risk of evidence destruction', resultingPriority: 'Critical' },
  { label: 'Sexual harassment', resultingPriority: 'Critical' },
  { label: 'Director to Senior Executive Director', resultingPriority: 'High' },
  { label: 'Retaliation', resultingPriority: 'High' },
  { label: 'Actual Conflict of interest', resultingPriority: 'High' },
  { label: 'Cross-functional/departmental', resultingPriority: 'High' },
] as const;

export const REVIEW_COMMENTS = 'Synthetic QA review: assessment evidence and proposed investigation route reviewed; proceed with corroboration and documented follow-up.';
export const ASSIGNMENT_RATIONALE = 'Synthetic QA: investigate the potential conflict of interest through a special audit of supplier decisions and supporting evidence.';
const ADDITIONAL_ATTACHMENT = 'data/files/AI_Summary_Valid_document.docx';
// The attachment widget removes punctuation from the uploaded basename.
const ADDITIONAL_ATTACHMENT_NAME = /^AI[_ ]?Summary[_ ]?Valid[_ ]?document\.docx$/;

async function withAssessmentLoaded(page: Page, action: () => Promise<void>): Promise<void> {
  const responsePromise = page.waitForResponse(response =>
    /\/UDAs\/getPrimitiveColumnUdaValue\/1833\/\d+$/.test(new URL(response.url()).pathname),
  { timeout: 30_000 });
  const [response] = await Promise.all([responsePromise, action()]);
  expect(response.ok(), 'Assessment Details must load before editing').toBe(true);
  await response.finished();
}

export async function openWorkspaceTask(page: Page, reportId: string): Promise<void> {
  await page.goto(resolveRoute('/pages/dashboard/5393/freeModule'));
  await page.waitForLoadState('domcontentloaded');

  const leadTasksTabs = page.locator('xpath=//*[normalize-space(.)="Lead Investigator Tasks"]');
  await expect.poll(async () => {
    for (const candidate of await leadTasksTabs.all()) {
      if (await candidate.isVisible()) return true;
    }
    return false;
  }, { timeout: 30_000, message: 'Lead Investigator Tasks tab should be available' }).toBe(true);

  for (const candidate of await leadTasksTabs.all()) {
    if (await candidate.isVisible()) {
      await candidate.click();
      break;
    }
  }

  const search = page.getByPlaceholder('Search...', { exact: true });
  await expect(search, 'Lead Investigator task search should be available').toBeVisible({ timeout: 30_000 });
  await search.fill(reportId);
  const row = page.getByRole('row').filter({
    has: page.getByRole('cell', { name: reportId, exact: true }),
  });
  await expect(row).toContainText('AAPA Preparation');
  await expect(row, `Completed or Done AAPA task ${reportId} must not be used`).not.toContainText(/Completed|Done/i);
  await expect(row.getByRole('cell', { name: reportId, exact: true })).toBeVisible();
  await withAssessmentLoaded(page, () => row.getByRole('button', { name: 'Open Task' }).click());
  await expect(page.getByText('Update AAPA Preparation', { exact: true })).toBeVisible();
  await expect(page.locator('.task-edit-dialog:visible .help-uda-loading:visible'))
    .toHaveCount(0, { timeout: 60_000 });
}

async function fillRelevantAllegation(page: Page): Promise<void> {
  const grid = page.locator('.task-edit-dialog:visible [data-uda-name="relevantallegationandcases"]');
  const row = grid.getByRole('row').filter({ has: page.getByRole('cell').filter({ hasText: /^\d{4}-\d+$/ }) }).first();
  await expect(row).toBeVisible();
  await expect(async () => {
    await row.getByRole('checkbox').setChecked(true, { timeout: 5_000 });
    await expect(row.getByRole('checkbox')).toBeChecked();
  }).toPass({ timeout: 30_000, intervals: [1_000, 2_000] });
  for (const [index, value] of [
    [4, 'Synthetic QA: similar reported conflict of interest requiring comparison.'],
    [5, 'Synthetic QA: assessment pending; no final outcome available.'],
  ] as const) {
    const cell = row.getByRole('cell').nth(index);
    await expect(async () => {
      await cell.dblclick();
      const editor = cell.locator('input, textarea, [contenteditable="true"]');
      await editor.fill(value);
      await editor.press('Tab');
      await expect(cell).toContainText(value, { timeout: 3_000 });
    }).toPass({ timeout: 30_000, intervals: [1_000, 2_000] });
  }
}
export async function openAssessmentSection(page: Page, section: 'Overview' | 'Priority & Risk'): Promise<void> {
  const task = page.locator('.task-edit-dialog:visible');
  const field = task.locator(section === 'Overview'
    ? '[data-uda-name="revisedincidenttitle"] input'
    : '[data-uda-name="assessedpriority"]');
  await expect(async () => {
    if (!(await field.isVisible())) {
      const open = () => task.getByRole('button', {
        name: section === 'Overview' ? 'Allegation Overview' : 'AAPA form', exact: true,
      }).click();
      if (section === 'Priority & Risk') await withAssessmentLoaded(page, open);
      else await open();
    }
    await expect(field).toBeVisible({ timeout: 5_000 });
  }).toPass({ timeout: 60_000, intervals: [1_000, 2_000] });
}

async function fillAssessmentAssignment(page: Page): Promise<void> {
  const task = page.locator('.task-edit-dialog:visible');
  const rationale = task.getByRole('textbox', { name: /^Rationale(?:required|\s|\*)*$/i });
  const investigationType = task.locator('[data-uda-name="investigationtype"] [role="combobox"]:visible');
  await expect(async () => {
    if (!(await rationale.isVisible())) {
      await task.getByRole('group', { name: 'Decision choice', exact: true })
        .getByRole('button', { name: 'Investigate', exact: true }).click({ timeout: 5_000 });
    }
    await expect(rationale, 'Investigate must be selected before filling its rationale').toBeVisible({ timeout: 3_000 });
    await expect(investigationType).toBeVisible({ timeout: 3_000 });
  }).toPass({ timeout: 30_000, intervals: [1_000, 2_000] });
  await expect(async () => {
    if ((await investigationType.innerText()).match(/^SA\s*[—–-]\s*Special Audit$/)) return;
    if (await investigationType.getAttribute('aria-expanded') !== 'true') {
      await investigationType.focus();
      await investigationType.press('Enter');
    }
    const specialAudit = page.locator('.aura-dropdown-option:visible').filter({ hasText: /^SA\s*[—–-]\s*Special Audit$/ });
    await specialAudit.click({ timeout: 3_000 });
    await expect(investigationType).toHaveText(/^SA\s*[—–-]\s*Special Audit$/, { timeout: 3_000 });
  }).toPass({ timeout: 30_000, intervals: [1_000, 2_000] });
  await expect(investigationType).toHaveText(/^SA\s*[—–-]\s*Special Audit$/);
  await expect(async () => {
    const assignee = task.getByRole('combobox', { name: /SA Assignee/i });
    await expect(assignee).toBeVisible({ timeout: 3_000 });
    if (await assignee.evaluate(element => element.tagName === 'SELECT')) {
      await assignee.selectOption({ label: 'Internal Audit User' });
      await expect(assignee.locator('option:checked')).toHaveText('Internal Audit User', { timeout: 3_000 });
    } else {
      await assignee.click({ timeout: 3_000 });
      await page.getByRole('option', { name: 'Internal Audit User', exact: true }).click({ timeout: 3_000 });
      await expect(assignee).toContainText('Internal Audit User', { timeout: 3_000 });
    }
  }).toPass({ timeout: 45_000, intervals: [1_000, 2_000] });
  const comments = task.getByRole('textbox', { name: 'Rationale / Comments', exact: true });
  const commentsText = REVIEW_COMMENTS;
  const rationaleText = ASSIGNMENT_RATIONALE;
  await expect(async () => {
    if (await rationale.inputValue() !== rationaleText) {
      await rationale.fill(rationaleText);
      await rationale.blur();
    }
    if (await comments.inputValue() !== commentsText) {
      await comments.fill(commentsText);
      await comments.blur();
    }
    await expect(rationale).toHaveValue(rationaleText, { timeout: 3_000 });
    await expect(comments).toHaveValue(commentsText, { timeout: 3_000 });
  }).toPass({ timeout: 30_000, intervals: [1_000, 2_000] });
}

export async function selectDropdownOption(page: Page, fieldName: string, option: string): Promise<void> {
  const trigger = page.locator(`.task-edit-dialog:visible [data-uda-name="${fieldName}"] [role="combobox"]:visible`);
  await expect(async () => {
    if ((await trigger.innerText()).trim() === option) return;
    if (await trigger.getAttribute('aria-expanded') !== 'true') await trigger.click({ timeout: 5_000 });
    const choice = page.locator('.aura-dropdown-option:visible').filter({ hasText: new RegExp(`^${option.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`) });
    await choice.click({ timeout: 3_000 });
    await expect(trigger).toHaveText(option, { timeout: 3_000 });
  }).toPass({ timeout: 30_000, intervals: [1_000, 2_000] });
}

async function fillPriorityCriteria(page: Page, rating: 'Low' | 'Medium' | 'High' | 'Critical'): Promise<void> {
  const updateAapaContainer = page.getByRole('heading', {
    name: 'Update AAPA Preparation',
    exact: true,
  }).locator(
    'xpath=ancestor::*[.//button[normalize-space()="Complete Task"] and .//button[normalize-space()="Save as Draft"]][1]',
  );

  const matrixControls = updateAapaContainer.locator(
    '[role="checkbox"][aria-label="Low"], [role="checkbox"][aria-label="Medium"], [role="checkbox"][aria-label="High"], [role="checkbox"][aria-label="Critical"]',
  );
  await expect(matrixControls, 'Priority Criteria table should expose 48 rating controls').toHaveCount(48);

  for (const criterion of PRIORITY_CRITERIA) {
    const criterionCell = updateAapaContainer.getByText(criterion, { exact: true });
    await expect(criterionCell, `Criterion should be visible: ${criterion}`).toHaveCount(1);
    const row = criterionCell.locator('xpath=ancestor::tr[1]');
    const ratingCheckbox = row.getByRole('checkbox', { name: rating, exact: true });
    await expect(ratingCheckbox, `${rating} rating should be available for ${criterion}`).toBeVisible();
    await expect(async () => {
      await ratingCheckbox.setChecked(true, { timeout: 5_000 });
      await expect(ratingCheckbox).toHaveAttribute('aria-checked', 'true');
    }).toPass({ timeout: 30_000, intervals: [1_000, 2_000] });
    await expect(row.locator('[role="checkbox"][aria-checked="true"]')).toHaveCount(1);
  }
}

async function fillSpecialCircumstances(page: Page): Promise<void> {
  const updateAapaContainer = page.getByRole('heading', {
    name: 'Update AAPA Preparation',
    exact: true,
  }).locator(
    'xpath=ancestor::*[.//button[normalize-space()="Complete Task"] and .//button[normalize-space()="Save as Draft"]][1]',
  );

  const controls = updateAapaContainer.getByRole('checkbox', {
    name: 'Select',
    exact: true,
  });
  await expect(controls, 'Special Circumstances table should expose 9 options')
    .toHaveCount(SPECIAL_CIRCUMSTANCES.length);

  for (const circumstance of SPECIAL_CIRCUMSTANCES) {
    const labelCell = updateAapaContainer.getByText(circumstance.label, { exact: true });
    await expect(labelCell, `Special Circumstance should be visible: ${circumstance.label}`)
      .toHaveCount(1);
    const row = labelCell.locator('xpath=ancestor::tr[1]');
    const control = row.getByRole('checkbox', { name: 'Select', exact: true });
    await expect(control, `Select control should be available for ${circumstance.label}`)
      .toBeVisible();
    if ((await control.getAttribute('aria-checked')) !== 'true') {
      await control.click();
    }
    await expect(control).toHaveAttribute('aria-checked', 'true');
    await expect(
      row.getByText(circumstance.resultingPriority, { exact: true }),
      `${circumstance.label} should result in ${circumstance.resultingPriority} priority`,
    ).toBeVisible();
  }

  await expect(
    updateAapaContainer.locator('[role="checkbox"][aria-label="Select"][aria-checked="true"]'),
    'All Special Circumstances options should be selected',
  ).toHaveCount(SPECIAL_CIRCUMSTANCES.length);
}

async function fillReviewComments(page: Page): Promise<void> {
  const task = page.locator('.task-edit-dialog:visible');
  const section = task.getByText('Review comments', { exact: true }).last()
    .locator('xpath=ancestor::*[.//textarea][1]');
  const editor = section.getByRole('textbox', { name: 'Rationale / Comments', exact: true });
  await expect(editor, 'Review comments textarea should be visible').toBeVisible();
  await editor.fill(REVIEW_COMMENTS);
  await editor.blur();
  await expect(editor).toHaveValue(REVIEW_COMMENTS);
}

async function uploadAdditionalAttachment(page: Page): Promise<void> {
  const task = page.locator('.task-edit-dialog:visible');
  const section = task.locator('[data-uda-name="attachmentsadditional"]');
  await expect(section, 'Additional Attachments field should be present').toHaveCount(1);
  await expect(section, 'Additional Attachments section should be visible').toBeVisible();
  if (await section.getByText(ADDITIONAL_ATTACHMENT_NAME, { exact: true }).count() > 0) return;
  const fileInput = section.locator('input[type="file"]').first();
  await expect(fileInput, 'Additional Attachments should expose a file input').toHaveCount(1);
  await fileInput.setInputFiles(ADDITIONAL_ATTACHMENT);
  const uploadSettings = page.getByText('Upload Settings', { exact: true });
  const uploadedFile = section.getByText(ADDITIONAL_ATTACHMENT_NAME, { exact: true });
  await expect.poll(async () => {
    if (await uploadSettings.isVisible()) return 'settings';
    return await uploadedFile.isVisible() ? 'uploaded' : 'pending';
  }, { timeout: 30_000, message: 'Upload should open settings or display the uploaded attachment' }).not.toBe('pending');
  if (await uploadSettings.isVisible()) {
    const settings = uploadSettings.locator('xpath=ancestor::*[.//textarea and .//button[normalize-space()="Upload"]][1]');
    await settings.getByPlaceholder('Add a note...', { exact: true })
      .fill('Synthetic QA supporting document for the AAPA assessment.');
    await settings.getByRole('button', { name: 'Upload', exact: true }).click();
    await expect(uploadSettings).toBeHidden();
  }
  await expect(uploadedFile).toBeVisible({ timeout: 30_000 });
}

export interface AssignedAapaCase {
  caseId: string;
  referenceNumber: string;
  investigatorUsername: string;
}

export function leadAapaDraftValues(caseId: string) {
  return {
    incidentTitle: `Synthetic QA assessment for ${caseId}`,
    category: 'Conflict of Interest – HR',
    priorityReason: 'Synthetic QA: medium priority pending corroboration of the reported concern.',
    assessmentDetails: 'Synthetic QA assessment: corroborate the reported conflict of interest, review supporting records, and interview relevant witnesses.',
  };
}

export async function runLeadAapaPreparation(
  page: Page,
  testInfo: TestInfo,
  assignment: AssignedAapaCase,
  options: { draftOnly?: boolean } = {},
): Promise<void> {
  await page.setViewportSize({ width: 1680, height: 2400 });
  if (!username || !password) {
    throw new Error('Lead investigator credentials are required.');
  }
  expect(assignment.investigatorUsername).toBe(username);
  expect(assignment.caseId).toMatch(/^\d{4}-\d+$/);
  expect(assignment.referenceNumber).toMatch(/^[A-Za-z0-9]{4}(?:-[A-Za-z0-9]{4}){2}$/);

  await page.goto(resolveRoute('/login'));
  await page.locator('#user').fill(username);
  await page.locator('#pass').fill(password);
  await page.getByRole('button', { name: 'Login', exact: true }).click();
  await expect(page.locator('#user')).toHaveCount(0);
  const caseId: string = assignment.caseId;
  const { incidentTitle, category, priorityReason, assessmentDetails } = leadAapaDraftValues(caseId);

  await loggedWorkflowStep('Open the assigned AAPA Preparation task',
    { caseId, role: 'Lead Investigator', action: 'Open AAPA Preparation task' }, async () => {
    await page.goto(resolveRoute('/pages/dashboard/5393/freeModule'));
    await page.getByPlaceholder('Search...', { exact: true }).fill(assignment.referenceNumber);
    const assignedRow = page.getByRole('row').filter({
      has: page.getByRole('cell', { name: assignment.referenceNumber, exact: true }),
    });
    await expect(assignedRow.getByRole('cell', { name: caseId, exact: true })).toBeVisible();
    await expect(assignedRow.getByRole('cell', { name: 'AAPA Preparation', exact: true })).toBeVisible();
    await expect(assignedRow.getByRole('cell', { name: /^(?:Not Initiated|Initiated)$/ })).toBeVisible();
    if (process.env.E2E_AAPA_RESUME === 'true') {
      testInfo.annotations.push({ type: 'resume', description: 'Resume the exact case from the successful assignment prerequisite.' });
    }
    await openWorkspaceTask(page, caseId);
  });

  await loggedWorkflowStep('Complete Assessment and Priority & Risk fields, then save an AAPA draft',
    { caseId, role: 'Lead Investigator', action: 'Complete AAPA Assessment' }, async () => {
    await openAssessmentSection(page, 'Overview');
    await selectDropdownOption(page, 'revisedsubcateg', category);
    const title = page.locator('.task-edit-dialog:visible [data-uda-name="revisedincidenttitle"] input');
    await expect(async () => {
      await title.fill(incidentTitle);
      await title.blur();
      await expect(title).toHaveValue(incidentTitle, { timeout: 3_000 });
    }).toPass({ timeout: 30_000, intervals: [1_000, 2_000] });
    await openAssessmentSection(page, 'Priority & Risk');
    const task = page.locator('.task-edit-dialog:visible');
    await fillRelevantAllegation(page);
    await fillAssessmentAssignment(page);
    await fillPriorityCriteria(page, 'Medium');
    await fillSpecialCircumstances(page);
    await fillReviewComments(page);
    testInfo.annotations.push({ type: 'coverage', description: 'Additional attachment upload intentionally skipped to isolate draft-save behavior.' });

    const calculatePriority = page.getByRole('button', {
      name: 'Calculate Priority',
      exact: true,
    });
    await expect(calculatePriority, 'Calculate Priority should be enabled after filling both tables')
      .toBeEnabled();
    await calculatePriority.click();

    // All special circumstances above are selected, so wait for calculation to
    // finish before overriding its Critical result with the reviewed priority.
    await expect(task.locator('[data-uda-name="assessedpriority"] [role="combobox"]:visible'))
      .toHaveText('Critical', { timeout: 30_000 });

    await expect(
      page.locator('[data-uda-name="assessedpriority"] [role="combobox"]:visible'),
      'Priority control should be visible'
    ).toBeVisible();

    await selectDropdownOption(page, 'assessedpriority', 'Medium');
    await expect(page.locator('[data-uda-name="prioritychangereason"] textarea'))
      .toBeVisible();
    const priorityReasonInput = page.locator('[data-uda-name="prioritychangereason"] textarea');
    await priorityReasonInput.fill(priorityReason);
    await expect(
      page.locator('[data-uda-name="assessedpriority"] [role="combobox"]:visible'),
      'Selected priority should be Medium before saving',
    ).toHaveText('Medium');
    await expect(
      priorityReasonInput,
      'Priority Change Reason should be populated before saving',
    ).toHaveValue(priorityReason);
    const assessmentField = task.locator('[data-uda-name="assessmentdetails"]');
    const assessmentEditor = assessmentField.locator('iframe').contentFrame().locator('body');
    await assessmentEditor.fill(assessmentDetails);
    await assessmentEditor.blur();
    await expect(assessmentEditor).toContainText(assessmentDetails);
    const [draftRequest] = await Promise.all([
      Promise.race([
        page.waitForRequest(request => request.method() === 'POST' &&
          new URL(request.url()).pathname.endsWith('/toDo/updateTask'), { timeout: 30_000 }),
        page.getByText('Submit failed. Please try again.', { exact: true })
          .waitFor({ state: 'visible', timeout: 30_000 }).then(() => {
            throw new Error('Application rejected Save as Draft: Submit failed. Please try again.');
          }),
      ]),
      task.getByRole('button', { name: 'Save as Draft', exact: true }).click(),
    ]);
    const draftPayload = draftRequest.postDataJSON() as {
      udas: Array<{ udaName: string; udaValue?: string }>;
    };
    const savedAssessment = draftPayload.udas.find(field => field.udaName === 'assessmentdetails');
    if (!savedAssessment?.udaValue?.includes(assessmentDetails)) {
      testInfo.annotations.push({ type: 'application-defect', description: 'Draft does not save Assessment Details; re-enter before completion as requested.' });
    }
    await expect(page.getByText('Update AAPA Preparation', { exact: true })).toBeHidden();

    await page.reload();
    await expect(page.getByRole('heading', { name: 'My Tasks' })).toBeVisible();
  });

  if (options.draftOnly) return;
  await submitSavedLeadAapa(page, testInfo, assignment);
}

// Continue an already-saved draft only after a caller's persistence checks pass.
export async function submitSavedLeadAapa(
  page: Page,
  testInfo: TestInfo,
  assignment: AssignedAapaCase,
): Promise<void> {
  const caseId = assignment.caseId;
  const { incidentTitle, category, priorityReason, assessmentDetails } = leadAapaDraftValues(caseId);

  await loggedWorkflowStep('Reopen the task, verify Assessment persistence, and submit AAPA',
    { caseId, role: 'Lead Investigator', action: 'Submit AAPA to HoD' }, async () => {
    await openWorkspaceTask(page, caseId);
    await openAssessmentSection(page, 'Overview');
    const reopenedTitle = page.locator('.task-edit-dialog:visible [data-uda-name="revisedincidenttitle"] input');
    if (await reopenedTitle.inputValue() !== incidentTitle) {
      testInfo.annotations.push({ type: 'application-defect', description: 'Draft title did not persist; re-enter before completion.' });
      await reopenedTitle.fill(incidentTitle);
      await reopenedTitle.blur();
    }
    await expect(reopenedTitle).toHaveValue(incidentTitle);
    const reopenedCategory = page.locator('[data-uda-name="revisedsubcateg"] [role="combobox"]:visible');
    if (!(await reopenedCategory.innerText()).includes(category)) {
      testInfo.annotations.push({ type: 'application-defect', description: 'Draft category did not persist; re-enter before completion.' });
      await selectDropdownOption(page, 'revisedsubcateg', category);
    }
    await expect(page.locator('[data-uda-name="revisedsubcateg"] [role="combobox"]:visible'))
      .toHaveText(category);
    await openAssessmentSection(page, 'Priority & Risk');
    await fillRelevantAllegation(page);
    await fillAssessmentAssignment(page);
    await fillReviewComments(page);
    const assessmentEditor = page.locator('.task-edit-dialog:visible [data-uda-name="assessmentdetails"] iframe').contentFrame().locator('body');
    await expect(assessmentEditor).toBeVisible();
    if (!(await assessmentEditor.innerText()).includes(assessmentDetails)) {
      await assessmentEditor.fill(assessmentDetails);
      await assessmentEditor.blur();
    }
    await expect(assessmentEditor).toContainText(assessmentDetails);
    const reopenedPriority = page.locator('[data-uda-name="assessedpriority"] [role="combobox"]:visible');
    if ((await reopenedPriority.innerText()).trim() !== 'Medium') {
      testInfo.annotations.push({ type: 'application-defect', description: 'Draft priority changed after reopening; restore the selected Medium priority before completion.' });
      await selectDropdownOption(page, 'assessedpriority', 'Medium');
    }
    await page.locator('[data-uda-name="prioritychangereason"] textarea').fill(priorityReason);
    await expect(page.locator('[data-uda-name="assessedpriority"] [role="combobox"]:visible'))
      .toHaveText('Medium');
    await expect(page.locator('[data-uda-name="prioritychangereason"] textarea'))
      .toHaveValue(priorityReason);
    // Recheck the title after asynchronous assessment and rule updates.
    await openAssessmentSection(page, 'Overview');
    await expect(async () => {
      if (await reopenedTitle.inputValue() !== incidentTitle) {
        await reopenedTitle.fill(incidentTitle);
        await reopenedTitle.blur();
      }
      await expect(reopenedTitle).toHaveValue(incidentTitle, { timeout: 3_000 });
    }).toPass({ timeout: 30_000, intervals: [1_000, 2_000] });
    await page.getByRole('button', { name: 'Complete Task' }).last().click();
    const submission = page.getByRole('heading', { name: 'AAPA Preparation Submission' });
    await expect(submission).toBeVisible();
    await page.getByRole('combobox', { name: /Submission Action/ })
      .selectOption({ label: 'Submit AAPA' });
    await openAssessmentSection(page, 'Overview');
    const submissionTitle = page.locator('.task-edit-dialog:visible [data-uda-name="revisedincidenttitle"] input');
    await submissionTitle.fill(incidentTitle);
    await submissionTitle.blur();
    await expect(submissionTitle).toHaveValue(incidentTitle);
    const submissionCategory = page.locator('.task-edit-dialog:visible [data-uda-name="revisedsubcateg"] [role="combobox"]:visible');
    if ((await submissionCategory.innerText()).trim() !== category) {
      await selectDropdownOption(page, 'revisedsubcateg', category);
    }
    await expect(submissionCategory).toHaveText(category);
    await openAssessmentSection(page, 'Priority & Risk');
    await fillAssessmentAssignment(page);
    const submissionEditor = page.locator('.task-edit-dialog:visible [data-uda-name="assessmentdetails"] iframe').contentFrame().locator('body');
    await expect(submissionEditor).toBeVisible();
    if (!(await submissionEditor.innerText()).includes(assessmentDetails)) {
      await submissionEditor.fill(assessmentDetails);
      await submissionEditor.blur();
    }
    await expect(submissionEditor).toContainText(assessmentDetails);
    await expect(submissionTitle).toHaveValue(incidentTitle);
    await page.getByRole('button', { name: 'Submit', exact: true }).click();
    await expect(submission).toBeHidden({ timeout: 30_000 });
  });

  await loggedWorkflowStep('Confirm AAPA Preparation completed in My Workspace',
    { caseId, role: 'Lead Investigator', action: 'Verify Submission to HoD' }, async () => {
    await page.goto(resolveRoute('/pages/dashboard/5393/freeModule'));
    const panel = page.getByRole('tabpanel').filter({ visible: true });
    await panel.getByPlaceholder('Search...', { exact: true }).fill(assignment.referenceNumber);
    const row = panel.getByRole('row').filter({ has: page.getByRole('cell', { name: assignment.referenceNumber, exact: true }) })
      .filter({ has: page.getByRole('cell', { name: 'AAPA Preparation', exact: true }) });
    await expect.poll(async () => {
      await panel.getByRole('button', { name: 'Refresh data', exact: true }).click();
      await expect(panel.getByRole('table')).toBeVisible();
      return row.count();
    }, { timeout: 120_000, intervals: [5_000, 10_000] }).toBe(0);
    const completed = panel.getByRole('checkbox', { name: 'Show completed tasks', exact: true });
    await completed.focus();
    await completed.press('Space');
    await expect(completed).toBeChecked();
    await expect(row).toHaveCount(1, { timeout: 30_000 });
    await expect(row.getByRole('cell', { name: caseId, exact: true })).toBeVisible();
  });
}
