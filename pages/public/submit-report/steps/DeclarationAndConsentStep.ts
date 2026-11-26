import { expect, Locator, Page } from '@playwright/test';
import { DeclarationAndConsentData, isDeclarationAccepted } from '../../../../models/public/DeclarationAndConsentData';

const ACK = 'I have read and understood the declaration above and wish to submit my report.';
const DECLARATION_HEADING = 'Declaration and Consent';
const SUBMIT_REPORT = 'Submit';

export class DeclarationAndConsentStep {
  constructor(private readonly page: Page) {}
  private acknowledgement(): Locator { return this.page.getByRole('checkbox', { name: ACK }); }
  private submitButton(): Locator { return this.page.getByRole('button', { name: SUBMIT_REPORT, exact: true }); }

  async verifyLoaded(): Promise<void> {
    await expect(this.page.getByRole('heading', { name: DECLARATION_HEADING, level: 2 })).toBeVisible();
    await expect(this.acknowledgement()).toBeVisible();
    await expect(this.submitButton()).toBeVisible();
  }

  async acceptAcknowledgement(): Promise<void> {
    const checkbox = this.acknowledgement();
    if (!(await checkbox.isChecked())) await checkbox.click();
    await expect(checkbox).toBeChecked();
    await checkbox.press('Tab');
  }

  async uncheckAcknowledgement(): Promise<void> { await this.acknowledgement().uncheck(); }

  async verifyAcknowledgementUnchecked(): Promise<void> {
    await expect(this.acknowledgement()).not.toBeChecked();
  }

  async verifyAcknowledgementChecked(): Promise<void> {
    await expect(this.acknowledgement()).toBeChecked();
  }

  async verifySubmitEnabled(): Promise<void> { await expect(this.submitButton()).toBeEnabled(); }
  async verifySubmitDisabled(): Promise<void> { await expect(this.submitButton()).toBeDisabled(); }
  async clickSubmit(): Promise<void> { await this.submitButton().click(); }

  async verifySubmissionBlockedWithoutAcknowledgement(): Promise<void> {
    await this.verifyAcknowledgementUnchecked();
    await this.clickSubmit();
    await expect(this.page.getByRole('heading', { name: DECLARATION_HEADING, level: 2 })).toBeVisible();
  }

  async fill(data: DeclarationAndConsentData): Promise<void> {
    if (!isDeclarationAccepted(data)) {
      await this.uncheckAcknowledgement();
      throw new Error('Declaration acknowledgement must be accepted before submission.');
    }

    await this.acceptAcknowledgement();
  }

  async submit(): Promise<void> {
    await this.verifyAcknowledgementChecked();
    await this.verifySubmitEnabled();
    await this.submitButton().click();
  }

  async back(): Promise<void> {
    await this.page.getByRole('button', { name: 'Previous', exact: true }).click();
  }
}
