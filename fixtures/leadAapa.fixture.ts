import { test as base } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { assignLeadAapaCase } from '../flows/staff/leadAapaAssignment';
import type { AssignedAapaCase } from '../flows/staff/leadAapaPreparation';
import { logWorkflowStage } from '../utils/workflowLogger';

export const test = base.extend<{ leadCase: AssignedAapaCase }>({
  leadCase: async ({ browser }, use, testInfo) => {
    const handoff = testInfo.project.metadata.assignmentResultFile;
    testInfo.setTimeout(typeof handoff === 'string' ? 720_000 : 1_500_000);
    let assignment: AssignedAapaCase;
    assignment = typeof handoff === 'string'
      ? await logWorkflowStage(
        { caseId: () => assignment?.caseId, role: 'Lead Investigator', action: 'Load assigned workflow case' },
        async () => {
          assignment = JSON.parse(await readFile(handoff, 'utf8')) as AssignedAapaCase;
          return assignment;
        })
      : await logWorkflowStage(
        { caseId: () => assignment?.caseId, role: 'HoD', action: 'Create and assign fresh AAPA case' },
        async () => {
          assignment = await base.step('Create and assign a fresh AAPA case', () =>
            assignLeadAapaCase(browser, testInfo, { freshCase: true }));
          return assignment;
        });
    testInfo.annotations.push({ type: 'case', description: assignment.caseId });
    testInfo.annotations.push({ type: 'reference', description: assignment.referenceNumber });
    await use(assignment);
  },
});
