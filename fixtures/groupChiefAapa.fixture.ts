import { test as hodTest } from './hodAapa.fixture';
import { runHodAapaReview } from '../flows/staff/hodAapaScenario';
import type { AssignedAapaCase } from '../flows/staff/leadAapaPreparation';

type GroupChiefCase = Pick<AssignedAapaCase, 'caseId' | 'referenceNumber'>;

export const test = hodTest.extend<{ groupChiefCase: GroupChiefCase }>({
  groupChiefCase: async ({ browser, hodCase }, use, testInfo) => {
    const configuredWorkflow = typeof testInfo.project.metadata.assignmentResultFile === 'string';
    testInfo.setTimeout(configuredWorkflow ? 240_000 : 1_800_000);
    if (!configuredWorkflow) {
      const context = await browser.newContext();
      try {
        const page = await context.newPage();
        await hodTest.step('Submit HOD approval for Group Chief review', () =>
          runHodAapaReview(page, browser, testInfo, hodCase, {
            branch: 'approval', action: 'Submit For Approval',
          }));
      } finally {
        await context.close();
      }
    }
    await use(hodCase);
  },
});
