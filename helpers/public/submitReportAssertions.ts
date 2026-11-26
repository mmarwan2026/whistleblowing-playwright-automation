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
  const [response] = await Promise.all([page.waitForResponse(
    response =>
      response.request().method() === 'POST' &&
      response.url().includes('/portal/v1/registration/submit'),
    { timeout: 30000 }
  ), submit.declarationAndConsent.submit()]);
  const status = response.status();

  expect(
    status,
    `${testId}: expected submission HTTP status >= 200`
  ).toBeGreaterThanOrEqual(200);

  expect(
    status,
    `${testId}: expected submission HTTP status < 300`
  ).toBeLessThan(300);

  const body = await response.json();

  expect(body.ok, `${testId}: Submit API should return ok=true`).toBe(true);
  expect(body.data, `${testId}: Submit API should return report data`).toBeTruthy();
  expect(
    body.data.reference,
    `${testId}: report reference must be generated`
  ).toMatch(/^[A-Za-z0-9]{4}(?:-[A-Za-z0-9]{4}){2}$/);
  expect(
    body.data.pin,
    `${testId}: report access code must be a six-digit value`
  ).toMatch(/^\d{6}$/);

  console.log(`[${testId}] Submission succeeded; credentials verified without logging them.`);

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
    `${testId}: success page reference must match the submitted report`
  ).toBe(body.data.reference);
  expect(
    displayedResult.pin,
    `${testId}: success page access code must be a six-digit value`
  ).toMatch(/^\d{6}$/);

  return {
    reference: body.data.reference,
    pin: body.data.pin
  };
}
