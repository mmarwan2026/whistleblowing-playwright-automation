import { expect, test } from '@playwright/test';

import { MinimumIdentifiedReportData } from '../../data/e2e/MinimumIdentifiedReportData';
import { IdentifiedReportFlow } from '../../flows/public/IdentifiedReportFlow';
import {
  loggedWorkflowStep,
  logVerifiedReportCredentials,
} from '../../utils/workflowLogger';

test.describe('Identified Report Submission - E2E', () => {
  test(
    'E2E-002 | Identified reporter submits minimum valid whistleblowing report successfully @e2e @public @intake',
    async ({ page }) => {
      const data = MinimumIdentifiedReportData;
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
          '01 | Complete reporter information': ['01 | Complete identified reporter information', 'Complete Identified Reporter Information'],
          '03 | Complete individuals involved': ['03 | Complete individuals involved', 'Complete Individuals Involved'],
          '04 | Complete entities involved': ['04 | Select entities: Not Aware', 'Select Entities: Not Aware'],
          '05 | Complete previous reporting': ['05 | Select previous reporting: No', 'Select Previous Reporting: No'],
        };
        const [stepTitle, stepAction] = labels[title] ?? [title, action];
        return test.step(stepTitle, () =>
          loggedWorkflowStep(stepTitle, stage(stepAction), callback),
        );
      };

      const result = await new IdentifiedReportFlow(page).submit(data, 'E2E-002', {
        runStep,
        afterIndividualsInvolved: async () => {
          const individual = data.individualsInvolved.individuals?.[0];
          await expect(
            page.getByRole('textbox', { name: 'Full Name 1', exact: true }),
          ).toHaveValue(individual!.fullName);
          await expect(
            page.getByRole('combobox', {
              name: 'Role in Reported Matter 1',
              exact: true,
            }),
          ).toHaveValue(individual!.roleInReportedMatter!);
        },
      });

      await test.step(
        '09 | Verify report reference and access code',
        async () => {
          expect(
            result.referenceNumber?.trim(),
            'Generated report reference must not be empty',
          ).toBeTruthy();

          expect(
            result.pin?.trim(),
            'Generated access code must not be empty',
          ).toBeTruthy();

          logVerifiedReportCredentials(
            result.referenceNumber,
            result.pin,
            {
              role: 'System',
              action: 'Verify Report Submission',
              revealLocalAccessCode: false,
            },
          );
        },
      );
    },
  );
});
