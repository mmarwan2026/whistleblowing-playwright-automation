import { Page, expect } from '@playwright/test';
import { SubmissionResult } from '../../../models/public/SubmissionResult';

export class SubmissionSuccessPage {
  constructor(private readonly page: Page) {}

  async expectSuccess(): Promise<void> {
    await expect(
      this.page.getByRole('heading', {
        name: 'Report Submitted Successfully',
        level: 1
      })
    ).toBeVisible();

    await expect(
      this.page.getByText('Save or download the credentials below before leaving this page.', {
        exact: true
      })
    ).toBeVisible();

    await expect(
      this.page.getByRole('button', {
        name: 'Download Credentials',
        exact: true
      })
    ).toBeVisible();

    await expect(
      this.page.getByRole('button', {
        name: 'Copy Credentials',
        exact: true
      })
    ).toBeVisible();
  }

  async getResult(): Promise<SubmissionResult> {
    const referenceNumber = await this.page
      .getByText(/^[A-Za-z0-9]{4}(?:-[A-Za-z0-9]{4}){2}$/)
      .innerText();

    const pin = await this.page
      .getByText(/^\d{6}$/)
      .innerText();

    return {
      referenceNumber: referenceNumber.trim(),
      pin: pin.trim()
    };
  }
}
