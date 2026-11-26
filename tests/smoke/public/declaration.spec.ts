import { expect, test } from '@playwright/test';
import { submitAndValidate } from '../../../helpers/public/submitReportAssertions';
import { openIntakeStep } from '../../../helpers/public/openIntakeStep';

test.describe.configure({ mode: 'serial' });

test('TC-092 | Declaration displays the current acknowledgement and submit action @smoke @public @intake', async ({ page }) => {
  const submit = await openIntakeStep(page, 'declarationAndConsent');
  await expect(page.getByRole('checkbox')).toHaveCount(1);
  await expect(page.getByRole('checkbox')).not.toBeChecked();
  await expect(page.getByRole('button', { name: 'Submit', exact: true })).toBeVisible();
  await submit.declarationAndConsent.verifySubmitEnabled();
});

test('TC-093 | Declaration blocks submission until acknowledgement is accepted @regression @validation @negative @public @intake', async ({ page }) => {
  const submit = await openIntakeStep(page, 'declarationAndConsent');
  await submit.declarationAndConsent.clickSubmit();
  await expect(page.getByRole('heading', { name: 'Declaration and Consent', level: 2 })).toBeVisible();
});

test('TC-096 | User can accept the current declaration acknowledgement @smoke @public @intake', async ({ page }) => {
  const submit = await openIntakeStep(page, 'declarationAndConsent');
  await submit.declarationAndConsent.acceptAcknowledgement();
  await submit.declarationAndConsent.verifyAcknowledgementChecked();
  await submit.declarationAndConsent.verifySubmitEnabled();
});

test('TC-097 | User can accept the declaration and submit the report successfully @smoke @public @intake', async ({ page }) => {
  const submit = await openIntakeStep(page, 'declarationAndConsent');
  await submit.declarationAndConsent.acceptAcknowledgement();
  const result = await submitAndValidate(page, submit, 'TC-097');
  expect(result.reference).toBeTruthy();
});
