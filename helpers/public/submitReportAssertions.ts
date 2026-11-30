import { expect, Page } from '@playwright/test';
import { SubmitReportPage } from '../../pages/public/submit-report/SubmitReportPage';
import { SubmissionSuccessPage } from '../../pages/public/submit-report/SubmissionSuccessPage';
import type { ReporterInfoData } from '../../models/public/ReporterData';
import type { ReportDetailsData } from '../../models/public/ReportDetailsData';

export interface SubmitReportResult {
  reference: string;
  pin: string;
}

export async function verifyReporterInformation(
  page: Page,
  data: ReporterInfoData,
): Promise<void> {
  const anonymousCheckbox = page.getByRole('checkbox', {
    name: /remain anonymous/i,
  });

  if (data.identityType === 'anonymous') {
    await expect(anonymousCheckbox).toBeChecked();
    await expect(
      page.getByRole('combobox', { name: /^Your Relationship to RSG/ })
        .locator('option:checked'),
    ).toHaveText(data.relationshipToRsg!);
    return;
  }

  await expect(anonymousCheckbox).not.toBeChecked();
  for (const [label, value] of [
    ['First Name', data.firstName],
    ['Last Name', data.lastName],
    ['Company', data.company],
    ['Department', data.department],
    ['Position', data.position],
  ] as const) {
    await expect(
      page.getByRole('textbox', { name: new RegExp(`^${label}\\s*\\*?$`, 'i') }),
    ).toHaveValue(value!);
  }

  if (data.phoneNumber) await expect(page.locator('#mobile')).toHaveValue(data.phoneNumber);
  if (data.emailAddress) await expect(page.locator('#email')).toHaveValue(data.emailAddress);
}

export async function verifyReportDetails(
  page: Page,
  data: ReportDetailsData,
): Promise<void> {
  await expect(page.locator('button#subcategory')).toContainText(data.category);
  await expect(page.locator('#incidentdescrip')).toHaveValue(data.incidentDescription);
  if (data.policyReference) await expect(page.locator('#whatrulepolicyo')).toHaveValue(data.policyReference);
  await expect(page.locator('#howdidyoubecome')).toHaveValue(data.awarenessMethod);
  if (data.location) await expect(page.locator('#incidentlocatio')).toHaveValue(data.location);
  await expect(page.locator('#incidentdate')).toHaveValue(data.incidentDate);
  await expect(page.getByRole('radio', { name: data.ongoing, exact: true })).toBeChecked();
}

export async function submitAndValidate(
  page: Page,
  submit: SubmitReportPage,
  testId: string
): Promise<SubmitReportResult> {
  // The UI is the contract under test. Waiting for an implementation-specific
  // endpoint made identified submissions fail even when the browser completed
  // the workflow successfully.
  await submit.declarationAndConsent.submit();

  await expect(
    page.getByRole('heading', {
      name: 'Declaration and Consent',
      level: 2
    })
  ).toBeHidden({ timeout: 30000 });

  await expect(
    page.getByText(
      'We could not save your application. Please try again.',
      { exact: true }
    )
  ).toBeHidden();

  const successPage = new SubmissionSuccessPage(page);
  await successPage.expectSuccess();

  const displayedResult = await successPage.getResult();
  expect(
    displayedResult.referenceNumber,
    `${testId}: success page reference must be a generated report reference`
  ).toMatch(/^[A-Za-z0-9]{4}(?:-[A-Za-z0-9]{4}){2}$/);
  expect(
    displayedResult.pin,
    `${testId}: success page access code must be a six-digit value`
  ).toMatch(/^\d{6}$/);

  return {
    reference: displayedResult.referenceNumber,
    pin: displayedResult.pin
  };
}
