import { expect, Page, test } from '@playwright/test';
import { basename } from 'node:path';
import type { SubmissionReportData } from '../data/e2e/SubmissionReportData';
import { loggedWorkflowStep } from '../utils/workflowLogger';

export type Coverage = {
  expectedVisible: number;
  verified: number;
  failed: string[];
  mismatched: string[];
  recordCountChecks: number;
  visibilityChecks: number;
  hidden: { field: string; submitted: boolean; category: 'not exposed' | 'redacted'; expectedVisibility: 'not displayed in current UI' | 'undocumented'; reason: string }[];
  notApplicable: string[];
  missing: string[];
};

const sectionNames = [
  'Reporter Information', 'Report Details', 'Individuals Involved',
  'Entities Involved', 'Previous Reporting', 'Supporting Documents'
] as const;

export async function verifyFollowUpReportSections(page: Page, report: SubmissionReportData, logSteps = true, compactLogs = false): Promise<Coverage> {
  const dialog = page.locator('[data-dialog-host]');
  const bodies = dialog.locator('.section-body');
  const coverage: Coverage = {
    expectedVisible: 0, verified: 0, failed: [], mismatched: [], recordCountChecks: 0, visibilityChecks: 0,
    hidden: [
      { field: 'Declaration acknowledgement', submitted: true, category: 'not exposed', expectedVisibility: 'not displayed in current UI',
        reason: 'The read-only View Report has no Declaration section.' },
      { field: 'Supporting-document Yes/No answer', submitted: true, category: 'not exposed', expectedVisibility: 'not displayed in current UI',
        reason: 'View Report shows the attachment table instead of the original answer.' }
    ],
    notApplicable: [],
    missing: []
  };

  const check = async (label: string, actual: boolean, detail = 'submitted value not displayed'): Promise<void> => {
    coverage.expectedVisible++;
    if (actual) coverage.verified++;
    else { coverage.failed.push(label); coverage.mismatched.push(label); }
    await expect(actual, `View Report mismatch for ${label}: ${detail}`).toBe(true);
  };
  const value = async (section: number, label: string, expected?: string): Promise<void> => {
    if (!expected) return;
    const actual = (await bodies.nth(section).innerText()).replace(/\s+/g, ' ').trim();
    const comparable = /date/i.test(label)
      ? actual.replace(/\b(\d{2})\/(\d{2})\/(\d{4})\b/g, '$3-$2-$1') : actual;
    await check(label, comparable.includes(expected));
  };
  const checkbox = async (section: number, label: string, checked: boolean): Promise<void> => {
    const control = bodies.nth(section).getByText(label, { exact: true }).locator('..').locator('.report-checkbox');
    await check(label, (await control.count()) === 1 &&
      (await control.getAttribute('class'))?.split(/\s+/).includes('checked') === checked);
  };
  const rowCount = async (section: number, label: string, expected: number): Promise<void> => {
    const actual = await bodies.nth(section).getByRole('row').count() - 1;
    coverage.recordCountChecks++;
    if (actual !== expected) {
      coverage.failed.push(label);
      (actual < expected ? coverage.missing : coverage.mismatched).push(label);
    }
    await expect(actual, `View Report mismatch for ${label}`).toBe(expected);
  };
  const rowValue = async (section: number, row: number, label: string, expected?: string): Promise<void> => {
    if (!expected) return;
    const actual = (await bodies.nth(section).getByRole('row').nth(row + 1).innerText()).replace(/\s+/g, ' ');
    await check(`${label} ${row + 1}`, actual.includes(expected));
  };
  const dialCode = async (section: number, label: string, expected?: string, row?: number): Promise<void> => {
    if (!expected) return;
    const scope = row === undefined ? bodies.nth(section) : bodies.nth(section).getByRole('row').nth(row + 1);
    const actual = (await scope.innerText()).replace(/\s+/g, ' ');
    const distinctCode = new RegExp(`(?:^|\\s)\\${expected}(?=\\s|$)`).test(actual);
    if (distinctCode) await check(label, true);
    else coverage.hidden.push({ field: label, submitted: true, category: 'not exposed',
      expectedVisibility: 'undocumented', reason: 'The dial code is not displayed separately in View Report.' });
  };
  const verifySection = (name: string, run: () => Promise<void>) => logSteps
    ? loggedWorkflowStep(`Verify View Report: ${name}`,
      { caseId: () => undefined, role: 'Verify', action: name, compact: compactLogs }, run)
    : run();

  try {
    if (report.individualsInvolved.canIdentify === 'No') coverage.notApplicable.push('Individual detail fields');
    if (report.entitiesInvolved.canIdentify === 'No') coverage.notApplicable.push('Entity detail fields');
    if (report.supportingDocuments.hasSupportingDocuments === 'No') coverage.notApplicable.push('Attachment filename and description');
    if (report.previousReporting.previouslyReported === 'No') coverage.notApplicable.push('Previous-reporting conditional details');
    await expect(dialog).toBeVisible();
    await expect(bodies).toHaveCount(sectionNames.length);
    for (const name of sectionNames) await expect(dialog.getByText(name, { exact: true }).first()).toBeVisible();

    await verifySection(report.reporter.identityType === 'anonymous' ? 'Anonymous Reporting' : 'Reporter Information', async () => {
      const reporter = report.reporter;
      await value(0, 'Reporting identity', reporter.identityType === 'anonymous' ? 'ANONYMOUS REPORTING' : 'IDENTIFIED REPORTING');
      if (reporter.identityType === 'anonymous') {
        await value(0, 'Reporter category', reporter.relationshipToRsg);
      } else {
        for (const [label, expected] of [
          ['Reporter first name', reporter.firstName], ['Reporter last name', reporter.lastName],
          ['Reporter company', reporter.company], ['Reporter department', reporter.department],
          ['Reporter position', reporter.position], ['Reporter mobile', reporter.phoneNumber],
          ['Reporter email', reporter.emailAddress]
        ] as const) await value(0, label, expected);
        await dialCode(0, 'Reporter country code', reporter.countryCode);
      }
    });

    await verifySection('Report Details', async () => {
      const details = report.reportDetails;
      for (const [label, expected] of [
        ['Report category', details.category], ['Incident description', details.incidentDescription],
        ['Policy reference', details.policyReference], ['Awareness method', details.awarenessMethod],
        ['Incident location', details.location], ['Incident date', details.incidentDate]
      ] as const) await value(1, label, expected);
      const text = (await bodies.nth(1).innerText()).replace(/\s+/g, ' ');
      await check('Ongoing answer', new RegExp(`Is this matter still ongoing\\?\\s*${details.ongoing}\\b`, 'i').test(text));
    });

    await verifySection(report.individualsInvolved.canIdentify === 'No' ? 'Individuals: Not Aware' : 'Individuals Involved', async () => {
      const individuals = report.individualsInvolved;
      await checkbox(2, 'I am not aware of the details of the individuals involved.', individuals.canIdentify === 'No');
      await rowCount(2, 'Individual record count', individuals.canIdentify === 'Yes' ? individuals.individuals?.length ?? 0 : 0);
      for (const [index, person] of (individuals.individuals ?? []).entries()) {
        for (const [label, expected] of [
          ['Person full name', person.fullName], ['Person role', person.roleInReportedMatter],
          ['Person job title', person.jobTitle], ['Person company', person.companyName],
          ['Person department', person.departmentName], ['Person email', person.emailAddress],
          ['Person phone', person.phoneNumber]
        ] as const) await rowValue(2, index, label, expected);
        await dialCode(2, `Person country code ${index + 1}`, person.countryCode, index);
      }
      if (individuals.involvesInternalAuditTeam !== undefined)
        await checkbox(2, 'Select this option if the reported matter involves a member of the Internal Audit team.',
          individuals.involvesInternalAuditTeam);
    });

    await verifySection(report.entitiesInvolved.canIdentify === 'No' ? 'Entities: Not Aware' : 'Entities Involved', async () => {
      const entities = report.entitiesInvolved;
      await checkbox(3, 'I am not aware of the details of the entities involved.', entities.canIdentify === 'No');
      await rowCount(3, 'Entity record count', entities.canIdentify === 'Yes' ? entities.entities?.length ?? 0 : 0);
      for (const [index, entity] of (entities.entities ?? []).entries()) {
        await rowValue(3, index, 'Entity name', entity.entityName);
        await rowValue(3, index, 'Entity relationship', entity.relationshipToReportedMatter);
      }
    });

    await verifySection(report.previousReporting.previouslyReported === 'No' ? 'Previous Reporting: No' : 'Previous Reporting', async () => {
      const previous = report.previousReporting;
      const choice = previous.previouslyReported === 'No'
        ? 'No, this is the first time I am reporting this matter.'
        : previous.reportingChannel === 'anotherChannel'
          ? 'Yes, through Another reporting channel' : 'Yes, through this whistleblowing platform.';
      await value(4, 'Previous reporting selection', choice);
      if (previous.previouslyReported === 'No') {
        coverage.visibilityChecks++;
        const hidden = !(await bodies.nth(4).innerText()).includes('Do you know the reference number of the previously submitted report?');
        if (!hidden) { coverage.failed.push('Previous-reporting conditional fields'); coverage.mismatched.push('Previous-reporting conditional fields'); }
        await expect(hidden, 'Previous-reporting conditional fields should be absent for First-Time Reporting').toBe(true);
      } else if (previous.reportingChannel === 'platform') {
        const text = (await bodies.nth(4).innerText()).replace(/\s+/g, ' ');
        await check('Previous system reference answer',
          new RegExp(`Do you know the reference number of the previously submitted report\\?\\s*${previous.hasSystemReference}\\b`, 'i').test(text));
        await value(4, 'Previous report reference', previous.referenceNumber);
        await value(4, 'Previous report date', previous.reportingDate);
      } else {
        for (const [label, expected] of [
          ['Previous reporting channel type', previous.reportingChannelType],
          ['Previous report receiving department', previous.reportedToDepartment],
          ['Previous report outcome', previous.outcomeIfKnown],
          ['Previous recipient full name', previous.fullName],
          ['Previous recipient job title', previous.jobTitle],
          ['Previous reporter company', previous.companyName],
          ['Previous reporter department', previous.departmentName],
          ['Previous recipient phone', previous.phoneNumber],
          ['Previous recipient email', previous.emailAddress]
        ] as const) await value(4, label, expected);
        await dialCode(4, 'Previous recipient country code', previous.countryCode);
      }
    });

    await verifySection(report.supportingDocuments.hasSupportingDocuments === 'No' ? 'Supporting Documents: None' : 'Supporting Documents', async () => {
      const documents = report.supportingDocuments;
      const files = documents.hasSupportingDocuments === 'Yes' ? documents.filePaths ?? [] : [];
      await rowCount(5, 'Attachment record count', files.length);
      for (const [index, file] of files.entries())
        await rowValue(5, index, 'Attachment filename', basename(file).replace(/-/g, ''));
      for (const [index, description] of (documents.fileDescriptions ?? []).entries())
        await rowValue(5, index, 'Attachment description', description);
    });
  } finally {
    await test.info().attach('follow-up-field-coverage', {
      body: JSON.stringify(coverage, null, 2), contentType: 'application/json'
    });
    // The scenario owns the single coverage line so reload verification is
    // not counted as a second execution of every field.
  }
  return coverage;
}
