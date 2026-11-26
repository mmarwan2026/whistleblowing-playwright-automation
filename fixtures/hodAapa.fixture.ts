import { test as base } from '@playwright/test';
import { readAapaHandoff } from '../config/aapaWorkflow';
import { prepareIndependentHodCase } from '../flows/staff/hodAapaSetup';
import type { AssignedAapaCase } from '../flows/staff/leadAapaPreparation';
import { logWorkflowStage } from '../utils/workflowLogger';

type HodBranch = 'approval' | 'return';
type HodCase = Pick<AssignedAapaCase, 'caseId' | 'referenceNumber'>;
type HodFixtures = {
  hodBranch: HodBranch;
  hodCase: HodCase;
};

export const test = base.extend<HodFixtures>({
  hodBranch: ['approval', { option: true }],
  hodCase: async ({ browser, hodBranch }, use, testInfo) => {
    const handoff = testInfo.project.metadata.assignmentResultFile;
    testInfo.setTimeout(typeof handoff === 'string' ? 240_000 : 1_500_000);
    let assignment: HodCase;
    assignment = typeof handoff === 'string'
      ? await logWorkflowStage(
        { caseId: () => assignment?.caseId, role: 'HoD', action: 'Load prepared workflow case' },
        async () => {
          assignment = await readAapaHandoff(handoff);
          return assignment;
        })
      : await prepareIndependentHodCase(browser, testInfo, hodBranch);
    testInfo.annotations.push({ type: 'case', description: assignment.caseId });
    testInfo.annotations.push({ type: 'reference', description: assignment.referenceNumber });
    await use(assignment);
  },
});
