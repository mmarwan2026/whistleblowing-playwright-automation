import { expect, Page, test } from '@playwright/test';
import { openIntakeStep } from '../../../helpers/public/openIntakeStep';

test.describe.configure({ mode: 'serial' });

async function openPersons(page: Page) {
  return openIntakeStep(page, 'individualsInvolved');
}

test.describe('Individuals Involved @public @intake', () => {
  test('TC-029 | User can continue when person details are unknown @smoke @public @intake', async ({ page }) => {
    const submit = await openPersons(page); await submit.individualsInvolved.fill({ canIdentify: 'No' }); await submit.individualsInvolved.next(); await submit.entitiesInvolved.verifyLoaded();
  });
  test('TC-030 | User can add a witness through Individuals Involved @smoke @public @intake', async ({ page }) => {
    const submit = await openPersons(page);
    await submit.individualsInvolved.fill({ canIdentify: 'Yes', individuals: [{ fullName: 'Synthetic Witness', jobTitle: 'Synthetic Specialist', companyName: 'Synthetic Test Company', roleInReportedMatter: 'Witness' }] });
    await expect(page.getByRole('textbox', { name: 'Full Name 1', exact: true })).toHaveValue('Synthetic Witness'); await expect(page.getByRole('combobox', { name: 'Role in Reported Matter 1', exact: true })).toHaveValue('Witness');
    expect(await submit.individualsInvolved.getIndividualCount()).toBe(1);
    await submit.individualsInvolved.next();
    await submit.entitiesInvolved.verifyLoaded();
  });
  test('TC-039 | User can add multiple current involved people @regression @public @intake', async ({ page }) => {
    const submit = await openPersons(page);
    await submit.individualsInvolved.fill({ canIdentify: 'Yes', individuals: [{ fullName: 'Synthetic Accused Person', jobTitle: 'Synthetic Manager', companyName: 'Synthetic Test Company', roleInReportedMatter: 'Alleged Perpetrator' }, { fullName: 'Synthetic Witness', jobTitle: 'Synthetic Specialist', companyName: 'Synthetic Test Company', roleInReportedMatter: 'Witness' }] });
    expect(await submit.individualsInvolved.getIndividualCount()).toBe(2); await expect(page.getByRole('textbox', { name: 'Full Name 2', exact: true })).toHaveValue('Synthetic Witness');
  });
  test('TC-041 | Person selection persists after Back navigation @regression @navigation @public @intake', async ({ page }) => {
    const submit = await openPersons(page);
    await submit.individualsInvolved.fill({ canIdentify: 'Yes', individuals: [{ fullName: 'Synthetic Persisted Witness', jobTitle: 'Synthetic Specialist', companyName: 'Synthetic Test Company', roleInReportedMatter: 'Witness' }] });
    await submit.individualsInvolved.next(); await submit.entitiesInvolved.back();
    await expect(page.getByRole('textbox', { name: 'Full Name 1', exact: true })).toHaveValue('Synthetic Persisted Witness'); await expect(page.getByRole('combobox', { name: 'Role in Reported Matter 1', exact: true })).toHaveValue('Witness');
  });
});
