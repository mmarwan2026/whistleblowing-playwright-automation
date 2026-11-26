import { test } from '../../fixtures/hodAapa.fixture';
import { runHodAapaReview, type HodReviewScenario } from '../../flows/staff/hodAapaScenario';

test.skip(({ browserName }) => browserName !== 'chromium', 'HOD workflow runs in Chromium');

const scenarios = [
  { branch: 'approval', title: 'submits AAPA for approval', action: 'Submit For Approval' },
  { branch: 'return', title: 'returns AAPA for revision', action: 'Return For Revision' },
] as const satisfies readonly (HodReviewScenario & { title: string })[];

for (const scenario of scenarios) {
  test.describe(scenario.branch, () => {
    test.use({ hodBranch: scenario.branch });
    test(`HOD ${scenario.title} @e2e @staff @aapa @hod`, async ({ context, browser, hodCase }, testInfo) => {
      const page = await context.newPage();
      await runHodAapaReview(page, browser, testInfo, hodCase, scenario);
    });
  });
}
