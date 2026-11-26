import {
  expect,
  Page
} from '@playwright/test';

import {
  basename
} from 'node:path';

import type {
  ReportData
} from '../../../models/public/ReportData';

export class FollowUpCasePage {

  constructor(
    private readonly page: Page
  ) { }

  // ==========================================================
  // VERIFY CASE PAGE LOADED
  // ==========================================================

  async expectLoaded(): Promise<void> {

    await expect(
      this.page.getByRole('heading', {
        name: 'Your Report',
        level: 1
      })
    ).toBeVisible();

    await expect(
      this.page.getByText(/Your access credentials have been verified\./i)
    ).toBeVisible();

    await expect(
      this.page.getByRole('button', {
        name: 'View Report',
        exact: true
      })
    ).toBeVisible();

    await expect(
      this.page.getByRole('button', {
        name: 'Mailbox',
        exact: true
      })
    ).toBeVisible();

    await expect(
      this.page.getByRole('button', {
        name: 'Attachment History',
        exact: true
      })
    ).toBeVisible();

    await this.expectSecureMailboxVisible();
  }

  // ==========================================================
  // VERIFY REFERENCE NUMBER
  // ==========================================================

  async expectReferenceNumber(
    referenceNumber: string
  ): Promise<void> {

    await expect(
      this.page.getByText(
        referenceNumber,
        {
          exact: true
        }
      )
    ).toBeVisible();
  }

  // ==========================================================
  // OPEN REPORT VIEW
  // ==========================================================

  async viewReport(): Promise<void> {

    const viewReportButton =
      this.page.getByRole('button', {
        name: 'View Report',
        exact: true
      });

    await expect(
      viewReportButton
    ).toBeVisible();

    await expect(
      viewReportButton
    ).toBeEnabled();

    await viewReportButton.click();
  }

  // ==========================================================
  // VERIFY SUBMITTED REPORT DATA
  // ==========================================================

  async expectSubmittedReport(
    report: Omit<ReportData, 'declarationAndConsent'>,
    alreadyOpen = false
  ): Promise<void> {

    if (!alreadyOpen) await this.viewReport();

    const reportView =
      this.page.locator('[data-dialog-host]');

    await expect(
      reportView,
      'View Report should finish loading before values are compared'
    ).not.toContainText('Opening the report…', { timeout: 30_000 });

    const expectedValues = [
      ['Reporter category', report.reporter.relationshipToRsg],
      ['Reporter first name', report.reporter.firstName],
      ['Reporter last name', report.reporter.lastName],
      ['Reporter company', report.reporter.company],
      ['Reporter department', report.reporter.department],
      ['Reporter position', report.reporter.position],
      ['Reporter mobile', report.reporter.phoneNumber],
      ['Reporter email', report.reporter.emailAddress],
      ['Report category', report.reportDetails.category],
      ['Incident description', report.reportDetails.incidentDescription],
      ['Policy reference', report.reportDetails.policyReference],
      ['Awareness method', report.reportDetails.awarenessMethod],
      ['Incident location', report.reportDetails.location],
      ['Incident date', report.reportDetails.incidentDate],
      ...(report.individualsInvolved.individuals ?? []).flatMap(person => [
        ['Person full name', person.fullName],
        ['Person position', person.jobTitle],
        ['Person company', person.companyName],
        ['Person department', person.departmentName],
        ['Person email', person.emailAddress],
        ['Person phone', person.phoneNumber],
        ['Person role', person.roleInReportedMatter]
      ]),
      ...(report.entitiesInvolved.entities ?? []).map(entity => ['Entity name', entity.entityName]),
      ...(report.supportingDocuments.filePaths ?? []).map(filePath => ['Evidence file', basename(filePath).replace(/-/g, '')]),
      ...(report.supportingDocuments.fileDescriptions ?? []).map(description => ['Evidence description', description]),
      ['Previously reported', report.previousReporting.previouslyReported],
      [
        'Previous reporting branch',
        report.previousReporting.reportingChannel === 'platform'
          ? 'Yes, through this whistleblowing platform.'
          : report.previousReporting.reportingChannel === 'anotherChannel'
            ? 'Yes, through Another reporting channel'
            : undefined
      ],
      ['Previous reporting channel type', report.previousReporting.reportingChannelType],
      ['Previous report receiving department', report.previousReporting.reportedToDepartment],
      ['Previous report outcome', report.previousReporting.outcomeIfKnown],
      ['Previous recipient full name', report.previousReporting.fullName],
      ['Previous recipient job title', report.previousReporting.jobTitle],
      ['Previous reporter company', report.previousReporting.companyName],
      ['Previous reporter department', report.previousReporting.departmentName],
      ['Previous report date', report.previousReporting.reportingDate]
    ].filter((entry): entry is [string, string] => Boolean(entry[1]));

    await expect(reportView.locator('.section-body').first()).toBeVisible();
    const actualReportText = await reportView.innerText();
    const normalizedActualReportText = actualReportText.replace(/\s+/g, ' ').trim();

    const ongoingAnswer = normalizedActualReportText.match(
      /Is (?:the Reported Matter Still Ongoing|this matter still ongoing)\?\s*(Not provided|Unsure|Unknown|Yes|No)/i
    )?.[1] ?? 'Not found';

    await expect(
      ongoingAnswer === report.reportDetails.ongoing,
      'View Report Ongoing answer should match the submitted value for the report'
    ).toBe(true);

    for (const [label, expectedValue] of expectedValues) {
      const dateField = label === 'Incident date' || label === 'Previous report date';
      const comparableText = dateField
        ? normalizedActualReportText.replace(/\b(\d{2})\/(\d{2})\/(\d{4})\b/g, '$3-$2-$1')
        : normalizedActualReportText;
      const isPresent = comparableText.includes(expectedValue);
      await expect(
        isPresent,
        `View Report mismatch for ${label}`
      ).toBe(true);
    }
    await this.page.locator('[data-dialog-host]').getByRole('button', { name: 'Close', exact: true }).click();
    await expect(reportView).toBeHidden();
  }

  // ==========================================================
  // VERIFY REPORT STATUS
  // ==========================================================

  async expectStatus(
    status: string
  ): Promise<void> {

    await expect(
      this.page.getByText(
        status,
        {
          exact: true
        }
      )
    ).toBeVisible();
  }

  // ==========================================================
  // VERIFY SECURE MAILBOX
  // ==========================================================

  async expectSecureMailboxVisible(): Promise<void> {

    await expect(
      this.page.getByRole('heading', {
        name: 'Secure Mailbox',
        level: 2
      })
    ).toBeVisible();
  }
}
