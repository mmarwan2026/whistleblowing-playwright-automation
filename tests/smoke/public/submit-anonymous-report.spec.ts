import { test, expect } from '@playwright/test';
import { AnonymousReportFlow } from '../../../flows/public/AnonymousReportFlow';
import { ReportFactory } from '../../../data/factories/ReportFactory';

test.describe.configure({ mode: 'serial' });

test('Submit anonymous report @smoke @public @intake',
async ({ page }) => {
  const result = await new AnonymousReportFlow(page)
    .submit(ReportFactory.anonymous(), 'SMOKE-ANONYMOUS');

  expect(result.referenceNumber).toBeTruthy();
  expect(result.pin).toBeTruthy();
});
