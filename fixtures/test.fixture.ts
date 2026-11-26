import {
  test as base,
  expect,
} from '@playwright/test';

import { StaffDashboardPage } from '../pages/staff/dashboard/StaffDashboardPage';

type TestFixtures = {
  dashboardPage: StaffDashboardPage;
};

export const test =
  base.extend<TestFixtures>({
    dashboardPage: async (
      { page },
      use,
    ) => {
      const dashboardPage =
        new StaffDashboardPage(page);

      await use(dashboardPage);
    },
  });

export { expect };
