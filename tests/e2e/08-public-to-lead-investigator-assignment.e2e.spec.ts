import { test } from '@playwright/test';
import {
  assignLeadInvestigator, createFreshPublicReport, prepareHodInitialReview, verifyLeadCaseReceipt,
} from '../../flows/staff/smartCaseSetup';

test('E2E-012 | Public report is assigned to its lead investigator @e2e @public @staff @aapa @slow', async ({ browser }, testInfo) => {
  test.setTimeout(720_000);
  console.log('[SETUP] Preparing Fresh Case and HoD Initial Review');
  const report = await test.step('Smart setup: submit a fresh public report', () =>
    createFreshPublicReport(browser, 'E2E-012'));
  const ready = await test.step('Smart setup: complete HoD Initial Review', () =>
    prepareHodInitialReview(browser, report));
  try {
    console.log('[TEST] LEAD INVESTIGATOR ASSIGNMENT');
    await assignLeadInvestigator(browser, ready);
    const assignment = await verifyLeadCaseReceipt(browser, ready, true);
    testInfo.annotations.push({ type: 'case', description: assignment.caseId });
    testInfo.annotations.push({ type: 'reference', description: assignment.referenceNumber });
  } finally {
    await ready.close();
  }
});
