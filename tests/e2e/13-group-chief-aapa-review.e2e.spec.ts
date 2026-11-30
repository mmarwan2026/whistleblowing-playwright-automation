import { test } from '../../fixtures/groupChiefAapa.fixture';
import { runGroupChiefAapaScenario } from '../../flows/staff/groupChiefAapaScenario';

// Both scenarios create cases through the same live application and staff accounts.
// Keep them independent, but avoid simultaneous setup in the default fullyParallel project.
test.describe.configure({ mode: 'default' });

test.skip(({ browserName }) => browserName !== 'chromium', 'Group Chief workflow runs in Chromium');

test('Group Chief approval verifies data and submits Approved AAPA @e2e @staff @aapa @groupchief', async ({ context, browser, groupChiefCase }, testInfo) => {
  const page = await context.newPage();
  await runGroupChiefAapaScenario({ page, browser }, testInfo, groupChiefCase, { branch: 'approval', action: 'Approved AAPA' });
});

test('Group Chief return verifies data and submits Return For Revision @e2e @staff @aapa @groupchief', async ({ context, browser, groupChiefCase }, testInfo) => {
  const page = await context.newPage();
  await runGroupChiefAapaScenario({ page, browser }, testInfo, groupChiefCase, { branch: 'return', action: 'Return For Revision' });
});
