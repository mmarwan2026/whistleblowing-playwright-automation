import { test } from '@playwright/test';

import { MinimumAnonymousReportData } from '../../data/e2e/MinimumAnonymousReportData';
import { AnonymousReportFlow } from '../../flows/public/AnonymousReportFlow';
import {
  loggedWorkflowStep,
  logVerifiedReportCredentials,
} from '../../utils/workflowLogger';

test.describe('Anonymous Report Submission - E2E', () => {
  test(
    'E2E-001 | Anonymous user can submit minimum valid whistleblowing report successfully @e2e @public @intake',
    async ({ page }) => {
      const data = MinimumAnonymousReportData;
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
          '01 | Complete reporter information': ['01 | Select anonymous reporting', 'Select Anonymous Reporting'],
          '03 | Complete individuals involved': ['03 | Select individuals: Not Aware', 'Select Individuals: Not Aware'],
          '04 | Complete entities involved': ['04 | Select entities: Not Aware', 'Select Entities: Not Aware'],
          '05 | Complete previous reporting': ['05 | Select previous reporting: No', 'Select Previous Reporting: No'],
        };
        const [stepTitle, stepAction] = labels[title] ?? [title, action];
        return test.step(stepTitle, () =>
          loggedWorkflowStep(stepTitle, stage(stepAction), callback),
        );
      };

      const result = await new AnonymousReportFlow(page).submit(data, 'E2E-001', {
        runStep,
      });

      await test.step(
        '09 | Verify report reference and access code',
        async () => {
          if (!result.referenceNumber?.trim()) {
            throw new Error('E2E-001: Generated report reference is missing.');
          }

          if (!result.pin?.trim()) {
            throw new Error('E2E-001: Generated access code is missing.');
          }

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
