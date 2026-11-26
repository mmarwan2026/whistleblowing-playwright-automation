import { expect, test } from '@playwright/test';

import {
  FullAnonymousAnotherChannelReportData,
  FullAnonymousFirstTimeReportData,
  FullAnonymousReportData,
} from '../../data/e2e/FullAnonymousReportData';
import { AnonymousReportFlow } from '../../flows/public/AnonymousReportFlow';
import {
  loggedWorkflowStep,
  logVerifiedReportCredentials,
} from '../../utils/workflowLogger';

const previousReportingOption = (data: typeof FullAnonymousReportData): string =>
  data.previousReporting.previouslyReported === 'No'
    ? 'No, this is the first time I am reporting this matter.'
    : data.previousReporting.reportingChannel === 'anotherChannel'
      ? 'Yes, through another reporting channel (e.g., line management, Human Resources, or Compliance).'
      : 'Yes, through this whistleblowing platform.';

test.describe('Anonymous Full Report Submission - E2E', () => {
  const scenarios = [
    { name: 'platform reporting', testId: 'E2E-005', data: FullAnonymousReportData },
    { name: 'another reporting channel', testId: 'E2E-006', data: FullAnonymousAnotherChannelReportData },
    { name: 'first-time reporting', testId: 'E2E-007', data: FullAnonymousFirstTimeReportData },
  ];

  for (const scenario of scenarios) {
    test(
      `${scenario.testId} | Anonymous reporter submits full report with ${scenario.name} @e2e @public @intake`,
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
              '01 | Select anonymous reporting and complete reporter information',
              'Select Anonymous Reporting',
            ],
            '03 | Complete individuals involved': [
              '03 | Complete and verify individuals involved',
              'Complete Individuals Involved',
            ],
            '04 | Complete entities involved': [
              '04 | Complete and verify entities involved',
              'Complete Entities Involved',
            ],
            '05 | Complete previous reporting': [
              `05 | Complete ${scenario.name}`,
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

        const result = await new AnonymousReportFlow(page).submit(data, scenario.testId, {
          runStep,
          afterIndividualsInvolved: async () => {
            const individuals = data.individualsInvolved.individuals ?? [];
            const nameFields = await page.getByRole('textbox', { name: /^Full Name \d+$/ }).all();
            const personCount = (await Promise.all(nameFields.map(field => field.inputValue())))
              .filter(value => value.trim() !== '').length;
            expect(
              personCount,
              'Person count should match test data',
            ).toBe(individuals.length);
            for (const [index, individual] of individuals.entries()) {
              await expect(
                page.getByRole('combobox', {
                  name: `Role in Reported Matter ${index + 1}`,
                  exact: true,
                }),
              ).toHaveValue(individual.roleInReportedMatter!);
            }
          },
          afterEntitiesInvolved: async () => {
            const entities = data.entitiesInvolved.entities ?? [];
            const nameFields = await page.getByRole('textbox', { name: /^Entity Name \d+$/ }).all();
            const entityCount = (await Promise.all(nameFields.map(field => field.inputValue())))
              .filter(value => value.trim() !== '').length;
            expect(
              entityCount,
              'Entity count should match test data',
            ).toBe(entities.length);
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

        expect(result.pin, 'Anonymous report should generate a PIN').toBeTruthy();
        logVerifiedReportCredentials(result.referenceNumber, result.pin, {
          role: 'Verify',
          action: 'Verify Report Submission',
          revealLocalAccessCode: true,
        });
      },
    );
  }
});
