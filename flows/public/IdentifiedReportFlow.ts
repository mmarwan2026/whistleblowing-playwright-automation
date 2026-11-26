import { Page } from '@playwright/test';
import { AnonymousReportFlow, AnonymousReportFlowOptions, SubmissionReportData } from './AnonymousReportFlow';

export class IdentifiedReportFlow {
  constructor(private readonly page: Page) {}

  async submit(
    report: SubmissionReportData,
    testId = 'E2E-004',
    options?: AnonymousReportFlowOptions,
  ) {
    report.reporter.identityType = 'identified';
    return new AnonymousReportFlow(this.page).submit(report, testId, options);
  }
}
