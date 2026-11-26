import type { Browser, TestInfo } from '@playwright/test';
import type { AssignedAapaCase } from './leadAapaPreparation';
import { prepareAssignedLeadCase, type InitialReviewDraftHook } from './smartCaseSetup';

/** Existing workflow entry point, retained for the HoD and draft-persistence suites. */
export function assignLeadAapaCase(
  browser: Browser,
  testInfo: TestInfo,
  options: {
    freshCase?: boolean;
    verifyAssignmentDetails?: boolean;
    onInitialReviewDraft?: InitialReviewDraftHook;
  } = {},
): Promise<AssignedAapaCase> {
  return prepareAssignedLeadCase(browser, testInfo, {
    fresh: options.freshCase,
    detailedReceipt: options.verifyAssignmentDetails,
    onInitialReviewDraft: options.onInitialReviewDraft,
  });
}
