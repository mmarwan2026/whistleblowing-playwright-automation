import {
  Page
} from '@playwright/test';

import {
  ReportData
} from '../../models/public/ReportData';

import {
  SubmissionResult
} from '../../models/public/SubmissionResult';

import {
  SubmitReportPage
} from '../../pages/public/submit-report/SubmitReportPage';

import {
  ReportingNoticePage
} from '../../pages/public/ReportingNoticePage';

import {
  submitAndValidate,
  verifyReporterInformation,
  verifyReportDetails
} from '../../helpers/public/submitReportAssertions';

export type SubmissionReportData = Omit<ReportData, 'declarationAndConsent'> & {
  declarationAndConsent?: ReportData['declarationAndConsent'];
};

export type SubmissionStepRunner = <T>(
  title: string,
  action: string,
  callback: () => Promise<T>,
) => Promise<T>;

export interface AnonymousReportFlowOptions {
  runStep?: SubmissionStepRunner;
  afterIndividualsInvolved?: () => Promise<void>;
  afterEntitiesInvolved?: () => Promise<void>;
  afterPreviousReporting?: () => Promise<void>;
  afterSupportingDocuments?: () => Promise<void>;
}

export class AnonymousReportFlow {

  private readonly submitPage:
    SubmitReportPage;

  private readonly noticePage:
    ReportingNoticePage;

  constructor(
    private readonly page: Page
  ) {

    this.submitPage =
      new SubmitReportPage(page);

    this.noticePage =
      new ReportingNoticePage(page);

  }


  // ==========================================================
  // SUBMIT ANONYMOUS REPORT
  // ==========================================================

  async submit(
    report: SubmissionReportData,
    testId = 'E2E-004',
    options: AnonymousReportFlowOptions = {},
  ): Promise<SubmissionResult> {

    const runStep: SubmissionStepRunner = options.runStep ??
      (<T>(_title: string, _action: string, callback: () => Promise<T>) => callback());

    // ========================================================
    // STEP 0 - REPORTING NOTICE
    // ========================================================

    await runStep('00 | Open reporting notice', 'Open Reporting Notice', async () => {
      await this.submitPage.open();
      await this.noticePage.verifyLoaded();
      await this.noticePage.next();
    });


    // ========================================================
    // STEP 1 - REPORTER INFO
    // ========================================================

    await runStep('01 | Complete reporter information', 'Complete Reporter Information', async () => {
      await this.submitPage.reporterInfo.verifyLoaded();
      await this.submitPage.reporterInfo.fill(report.reporter);
      await verifyReporterInformation(this.page, report.reporter);
      await this.submitPage.reporterInfo.next();
    });


    // ========================================================
    // STEP 2 - REPORT DETAILS
    // ========================================================

    await runStep('02 | Complete report details', 'Complete Report Details', async () => {
      await this.submitPage.reportDetails.verifyLoaded();
      await this.submitPage.reportDetails.fill(report.reportDetails);
      await verifyReportDetails(this.page, report.reportDetails);
      await this.submitPage.reportDetails.next();
    });


    // ========================================================
    // STEP 3 - INDIVIDUALS INVOLVED
    // ========================================================

    await runStep('03 | Complete individuals involved', 'Complete Individuals Involved', async () => {
      await this.submitPage.individualsInvolved.verifyLoaded();
      await this.submitPage.individualsInvolved.fill(report.individualsInvolved);
      await options.afterIndividualsInvolved?.();
      await this.submitPage.individualsInvolved.next();
    });


    // ========================================================
    // STEP 4 - ENTITIES INVOLVED
    // ========================================================

    await runStep('04 | Complete entities involved', 'Complete Entities Involved', async () => {
      await this.submitPage.entitiesInvolved.verifyLoaded();
      await this.submitPage.entitiesInvolved.fill(report.entitiesInvolved);
      await options.afterEntitiesInvolved?.();
      await this.submitPage.entitiesInvolved.next();
    });


    // ========================================================
    // STEP 5 - PREVIOUS REPORTING
    // ========================================================

    await runStep('05 | Complete previous reporting', 'Complete Previous Reporting', async () => {
      await this.submitPage.previousReporting.verifyLoaded();
      await this.submitPage.previousReporting.fill(report.previousReporting);
      await options.afterPreviousReporting?.();
      await this.submitPage.previousReporting.next();
    });


    // ========================================================
    // STEP 6 - SUPPORTING DOCUMENTS
    // ========================================================

    await runStep('06 | Complete supporting documents', 'Complete Supporting Documents', async () => {
      await this.submitPage.supportingDocuments.verifyLoaded();
      await this.submitPage.supportingDocuments.fill(report.supportingDocuments);
      if (report.supportingDocuments.hasSupportingDocuments === 'No') {
        await this.submitPage.supportingDocuments.selectEvidenceAnswer('No');
      }
      await options.afterSupportingDocuments?.();
      await this.submitPage.supportingDocuments.next();
    });


    // ========================================================
    // DECLARATION
    // ========================================================

    await runStep('07 | Accept declaration', 'Accept Declaration', async () => {
      await this.submitPage.declarationAndConsent.verifyLoaded();
      await this.fillDeclaration(report);
    });


    // ========================================================
    // SUBMIT + VALIDATE
    // ========================================================

    const result = await runStep(
      '08 | Submit report and verify success',
      'Submit Report',
      () => submitAndValidate(this.page, this.submitPage, testId),
    );


    // ========================================================
    // ANONYMOUS ACCESS CREDENTIAL VALIDATION
    // ========================================================

    const referenceNumber =
      result.reference;

    const pin =
      result.pin;

    if (!referenceNumber) {
      throw new Error(
        'Anonymous report submission succeeded but no reference number was returned.'
      );
    }

    if (!pin) {
      throw new Error(
        'Anonymous report submission succeeded but no access PIN was returned.'
      );
    }

    // Never log the PIN or complete submission response.

    return {
      referenceNumber,
      pin
    };
  }


  // ==========================================================
  // DECLARATION
  // ==========================================================

  private async fillDeclaration(
    report: SubmissionReportData
  ): Promise<void> {

    if (report.declarationAndConsent && !report.declarationAndConsent.acknowledged) {
      throw new Error(
        'AnonymousReportFlow requires the declaration acknowledgement to be accepted.'
      );
    }

    await this.submitPage
      .declarationAndConsent
       .acceptAcknowledgement();
  }
}
