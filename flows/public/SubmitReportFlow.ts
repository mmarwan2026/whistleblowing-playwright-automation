import { Page } from '@playwright/test';

import {
  SubmitReportPage
} from '../../pages/public/submit-report/SubmitReportPage';

import {
  ReportingNoticePage
} from '../../pages/public/ReportingNoticePage';

export type SubmitReportTargetStep =
  | 'reporterInfo'
  | 'reportDetails'
  | 'individualsInvolved'
  | 'entitiesInvolved'
  | 'supportingDocuments'
  | 'previousReporting';

export class SubmitReportFlow {
  readonly submit: SubmitReportPage;
  readonly notice: ReportingNoticePage;

  constructor(private readonly page: Page) {
    this.submit = new SubmitReportPage(page);
    this.notice = new ReportingNoticePage(page);
  }

  async start(): Promise<void> {
    await this.submit.open();
    await this.notice.verifyLoaded();
    await this.notice.next();
    await this.submit.reporterInfo.verifyLoaded();
  }

  async completeValidReporterInfo(): Promise<void> {
    await this.submit.reporterInfo.verifyLoaded();

    await this.submit.reporterInfo.fill({
      identityType: 'identified',
      firstName: 'Synthetic',
      lastName: 'Reporter',
      company: 'Synthetic Test Company',
      department: 'Synthetic Quality Assurance',
      position: 'Synthetic QA Engineer',
      phoneNumber: '+201000000002',
      countryCode: '+20',
      emailAddress: 'flow.reporter@example.test'
    });

    await this.submit.reporterInfo.next();
    await this.submit.reportDetails.verifyLoaded();
  }

  async completeValidReportDetails(): Promise<void> {
    await this.submit.reportDetails.verifyLoaded();
    await this.submit.reportDetails.fill({
      category: 'Conflict of interest - Commercial',
      incidentDescription: 'Synthetic flow validation report.',
      policyReference: 'Synthetic policy reference',
      awarenessMethod: 'Synthetic automation validation.',
      location: 'Synthetic test location',
      incidentDate: '2026-01-01',
      ongoing: 'No'
    });
    await this.submit.reportDetails.next();
  }

  async completeValidIndividualsInvolved(): Promise<void> {
    await this.submit.individualsInvolved.verifyLoaded();

    await this.submit.individualsInvolved.fill({
      canIdentify: 'Yes',
      individuals: [
        {
          fullName: 'Synthetic Involved Person',
          jobTitle: 'Synthetic Manager',
          companyName: 'Synthetic Test Company',
          departmentName: 'Synthetic Department',
          emailAddress: 'involved.person@example.test',
          phoneNumber: '0500000003',
          roleInReportedMatter: 'Victim'
        }
      ]
    });

    await this.submit.individualsInvolved.next();
    await this.submit.entitiesInvolved.verifyLoaded();
  }

  async completeValidEntitiesInvolved(): Promise<void> {
    await this.submit.entitiesInvolved.verifyLoaded();
    await this.submit.entitiesInvolved.fill({ canIdentify: 'No' });
    await this.submit.entitiesInvolved.next();
    await this.submit.previousReporting.verifyLoaded();
  }

  async completeValidPreviousReporting(): Promise<void> {
    await this.submit.previousReporting.verifyLoaded();
    await this.submit.previousReporting.fill({ previouslyReported: 'No' });
    await this.submit.previousReporting.next();
    await this.submit.supportingDocuments.verifyLoaded();
  }

  async completeValidSupportingDocuments(): Promise<void> {
    await this.submit.supportingDocuments.verifyLoaded();
    await this.submit.supportingDocuments.selectEvidenceAnswer('No');
    await this.submit.supportingDocuments.next();
    await this.submit.declarationAndConsent.verifyLoaded();
  }

  async goTo(
    target: SubmitReportTargetStep
  ): Promise<void> {
    await this.start();

    if (target === 'reporterInfo') return;

    await this.completeValidReporterInfo();

    if (target === 'reportDetails') return;

    await this.completeValidReportDetails();

    if (target === 'individualsInvolved') return;

    await this.completeValidIndividualsInvolved();

    if (target === 'entitiesInvolved') return;

    await this.completeValidEntitiesInvolved();

    if (target === 'previousReporting') return;

    await this.completeValidPreviousReporting();

    if (target === 'supportingDocuments') return;

    throw new Error(
      `Unsupported Submit Report target step: ${String(target)}`
    );
  }
}
