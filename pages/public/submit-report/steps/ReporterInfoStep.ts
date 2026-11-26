import { expect, Page } from '@playwright/test';
import { ReporterInfoData } from '../../../../models/public/ReporterData';

const ANONYMOUS_LABEL =
  'I do not wish to disclose my identity and would like to remain anonymous.';

export class ReporterInfoStep {
  constructor(private readonly page: Page) {}

  private anonymousCheckbox() {
    return this.page.getByRole('checkbox', { name: ANONYMOUS_LABEL });
  }

  async verifyLoaded(): Promise<void> {
    await expect(this.page.getByRole('heading', {
      name: 'Reporter Information', level: 2
    })).toBeVisible();
    await expect(this.anonymousCheckbox()).toBeVisible();
    await expect(this.page.getByRole('button', { name: 'Next', exact: true })).toBeVisible();
  }

  async selectAnonymous(): Promise<void> {
    const checkbox = this.anonymousCheckbox();
    if (!(await checkbox.isChecked())) await checkbox.check();
    await expect(checkbox).toBeChecked();

    const modal = this.page.getByRole('dialog');
    const continueButton = modal.getByRole('button', { name: 'Continue', exact: true });
    await expect(continueButton).toBeVisible();
    await continueButton.click();
    await expect(modal).toBeHidden();
  }

  async selectIdentified(): Promise<void> {
    const checkbox = this.anonymousCheckbox();
    if (await checkbox.isChecked()) await checkbox.uncheck();
    await this.verifyIdentifiedFieldsVisible();
  }

  async selectRelationshipToRsg(category: string): Promise<void> {
    const field = this.page.getByRole('combobox', { name: /^Your Relationship to RSG/ });
    await expect(field).toBeVisible();
    await field.selectOption({ label: category });
    await expect(field.locator('option:checked')).toHaveText(category);
  }

  async verifyIdentifiedFieldsVisible(): Promise<void> {
    for (const field of ['First Name', 'Last Name', 'Company', 'Department', 'Position']) {
      await expect(this.page.getByRole('textbox', {
        name: new RegExp(`^${field}\\s*\\*?$`, 'i')
      })).toBeVisible();
    }
  }

  async fillIdentifiedReporter(data: ReporterInfoData): Promise<void> {
    const required: Array<keyof ReporterInfoData> = [
      'firstName', 'lastName', 'company', 'department', 'position'
    ];
    const missing = required.filter(field => !data[field]);
    if (missing.length) throw new Error(`Missing identified reporter data: ${missing.join(', ')}`);

    for (const [label, value] of [
      ['First Name', data.firstName], ['Last Name', data.lastName],
      ['Company', data.company], ['Department', data.department],
      ['Position', data.position]
    ] as const) {
      await this.page.getByRole('textbox', { name: new RegExp(`^${label}\\s*\\*?$`, 'i') }).fill(value!);
    }

    if (data.phoneNumber) {
      const mobileChannel = this.page.getByRole('checkbox', { name: 'Phone', exact: true });
      await mobileChannel.check();

      const countryCode = data.countryCode;
      await this.page.locator('#mobile').fill(data.phoneNumber);
      if (countryCode) {
        await this.page.locator('button').filter({ hasText: /^Select$/ }).click();
        await this.page.getByPlaceholder('Search by country or code').fill(countryCode);
        if (!/^\+\d+$/.test(countryCode)) throw new Error('countryCode must be a dialing code such as +20.');
        await this.page.getByRole('option', { name: new RegExp(`\\${countryCode}$`) }).click();
      }
    }

    if (data.emailAddress) {
      const emailChannel = this.page.getByRole('checkbox', { name: 'Email', exact: true });
      await emailChannel.check();
      await this.page.locator('#email').fill(data.emailAddress);
    }
  }

  async fill(data: ReporterInfoData): Promise<void> {
    if (data.identityType === 'anonymous') {
      await this.selectAnonymous();
      if (!data.relationshipToRsg) throw new Error('relationshipToRsg is required for anonymous reporter.');
      await this.selectRelationshipToRsg(data.relationshipToRsg);
      return;
    }
    await this.selectIdentified();
    await this.fillIdentifiedReporter(data);
  }

  async next(): Promise<void> {
    await this.page.getByRole('button', { name: 'Next', exact: true }).click();
  }

}
