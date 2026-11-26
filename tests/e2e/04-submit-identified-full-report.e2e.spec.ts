import { expect, test } from '@playwright/test';

import {
  FullIdentifiedAnotherChannelReportData,
  FullIdentifiedFirstTimeReportData,
  FullIdentifiedReportData,
} from '../../data/e2e/FullIdentifiedReportData';
import { IdentifiedReportFlow } from '../../flows/public/IdentifiedReportFlow';
import {
  loggedWorkflowStep,
  logVerifiedReportCredentials,
} from '../../utils/workflowLogger';

const previousReportingOption = (data: typeof FullIdentifiedReportData): string =>
  data.previousReporting.previouslyReported === 'No'
    ? 'No, this is the first time I am reporting this matter.'
    : data.previousReporting.reportingChannel === 'anotherChannel'
      ? 'Yes, through another reporting channel (e.g., line management, Human Resources, or Compliance).'
      : 'Yes, through this whistleblowing platform.';

test.describe('Identified Full Report Submission - E2E', () => {
  const scenarios = [
    { name: 'platform reporting', testId: 'E2E-008', data: FullIdentifiedReportData },
    { name: 'another reporting channel', testId: 'E2E-009', data: FullIdentifiedAnotherChannelReportData },
    { name: 'first-time reporting', testId: 'E2E-011', data: FullIdentifiedFirstTimeReportData },
  ];

  for (const scenario of scenarios) {
    test(
      `${scenario.testId} | Identified reporter submits full report with ${scenario.name} @e2e @public @intake`,
      async ({ page }) => {
        const data = scenario.data;
        const stage = (action: string) => ({
          caseId: () => undefined,
          role: 'Reporter' as const,
          action,
        });

        const runStep = async <T>(
          title: string,
          action: string,
          callback: () => Promise<T>,
        ): Promise<T> => {
          const labels: Record<string, [string, string]> = {
            '01 | Complete reporter information': [
              '01 | Select identified reporting and fill reporter information',
              'Select Identified Reporting',
            ],
            '03 | Complete individuals involved': [
              '03 | Complete individuals involved',
              'Complete Individuals Involved',
            ],
            '04 | Complete entities involved': [
              '04 | Complete entities involved',
              'Complete Entities Involved',
            ],
            '05 | Complete previous reporting': [
              '05 | Complete the selected previous-reporting branch',
              data.previousReporting.previouslyReported === 'No'
                ? 'Select First-Time Reporting'
                : data.previousReporting.reportingChannel === 'anotherChannel'
                  ? 'Complete Previous Reporting (Another Channel)'
                  : 'Complete Previous Reporting (Platform)',
            ],
            '06 | Complete supporting documents': [
              '06 | Complete supporting documents and verify the upload',
              'Complete Supporting Documents',
            ],
            '07 | Accept declaration': [
              '07 | Accept and verify declaration and consent',
              'Accept Declaration',
            ],
            '08 | Submit report and verify success': [
              '08 | Submit the report and validate the success page',
              'Submit Report',
            ],
          };
          const [stepTitle, stepAction] = labels[title] ?? [title, action];
          return test.step(stepTitle, () =>
            loggedWorkflowStep(stepTitle, stage(stepAction), callback),
          );
        };

        const result = await new IdentifiedReportFlow(page).submit(data, scenario.testId, {
          runStep,
          afterIndividualsInvolved: async () => {
            const individual = data.individualsInvolved.individuals?.[0];
            await expect(
              page.getByRole('textbox', { name: 'Full Name 1', exact: true }),
            ).toHaveValue(individual!.fullName);
          },
          afterEntitiesInvolved: async () => {
            const entities = data.entitiesInvolved.entities ?? [];
            const nameFields = await page.getByRole('textbox', { name: /^Entity Name \d+$/ }).all();
            const entityCount = (await Promise.all(nameFields.map(field => field.inputValue())))
              .filter(value => value.trim() !== '').length;
            expect(entityCount, 'Entity count should match test data').toBe(entities.length);
          },
          afterPreviousReporting: async () => {
            await expect(
              page.getByRole('radio', {
                name: previousReportingOption(data),
                exact: true,
              }),
            ).toBeChecked();
          },
          afterSupportingDocuments: async () => {
            await expect(page.getByText('AI_Summary_Valid_PDF.pdf', { exact: true })).toBeVisible();
            await expect(page.locator('textarea[id^="evidence-description-"]')).toHaveValue(
              data.supportingDocuments.fileDescriptions?.[0]!,
            );
          },
        });

        expect(result.pin, 'Identified report should generate a follow-up access code').toBeTruthy();
        logVerifiedReportCredentials(result.referenceNumber, result.pin, {
          role: 'Verify',
          action: 'Verify Report Submission',
          revealLocalAccessCode: true,
        });
      },
    );
  }
});
