import { test } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { assignLeadAapaCase } from '../../flows/staff/leadAapaAssignment';
import { runLeadAapaPreparation, type AssignedAapaCase } from '../../flows/staff/leadAapaPreparation';
import { verifyHodAapaReceipt } from '../../flows/staff/hodAapaScenario';

test('E2E-013 | Lead investigator saves, resumes, and completes AAPA Preparation @e2e @staff @aapa @slow', async ({ context, browser }, testInfo) => {
  const assignmentResultFile = testInfo.project.metadata.assignmentResultFile;
  const hasAssignmentProject = typeof assignmentResultFile === 'string';
  test.setTimeout(hasAssignmentProject ? 540_000 : 1_200_000);
  console.log('[SETUP] Preparing Assigned Lead Case');
  const assignment: AssignedAapaCase = hasAssignmentProject
    ? JSON.parse(await readFile(assignmentResultFile, 'utf8'))
    : await test.step('Create and assign a fresh case', () => assignLeadAapaCase(browser, testInfo, { freshCase: true }));
  console.log('[TEST] LEAD AAPA PREPARATION');
  const page = await context.newPage();
  await runLeadAapaPreparation(page, testInfo, assignment);
  const hodContext = await browser.newContext();
  try {
    await verifyHodAapaReceipt(await hodContext.newPage(), testInfo, assignment);
  } finally {
    await hodContext.close();
  }
});
