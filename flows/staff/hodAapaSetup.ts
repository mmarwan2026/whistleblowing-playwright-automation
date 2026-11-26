import { test, type Browser, type TestInfo } from '@playwright/test';
import { assignLeadAapaCase } from './leadAapaAssignment';
import { runLeadAapaPreparation, type AssignedAapaCase } from './leadAapaPreparation';
import { logWorkflowStage } from '../../utils/workflowLogger';

export async function prepareIndependentHodCase(
  browser: Browser,
  testInfo: TestInfo,
  _branch: 'approval' | 'return',
): Promise<AssignedAapaCase> {
  let assignment: AssignedAapaCase | undefined;
  assignment = await logWorkflowStage(
    { caseId: () => assignment?.caseId, role: 'HoD', action: 'Create and assign fresh AAPA case' },
    () => test.step('Create and assign a fresh AAPA case', async () => {
      assignment = await assignLeadAapaCase(browser, testInfo, { freshCase: true });
      return assignment;
    }));

  const context = await browser.newContext();
  try {
    const page = await context.newPage();
    await test.step('Prepare and submit AAPA for HOD review', () =>
      runLeadAapaPreparation(page, testInfo, assignment!));
  } finally {
    await context.close();
  }

  return assignment;
}
