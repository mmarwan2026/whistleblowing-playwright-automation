import { expect, Page } from '@playwright/test';

export class ReportingNoticePage {
  constructor(private readonly page: Page) { }

  async verifyLoaded() {
    await expect(
      this.page.getByRole('heading', {
      name: 'Reporting & Confidentiality Notice',
      level: 1
      })
    ).toBeVisible();

    await expect(
      this.page.getByRole('button', {
        name: 'Agree and Continue'
      })
    ).toBeVisible();

    await expect(
      this.page.getByRole('link', { name: /^(Back|Cancel)$/ })
    ).toBeVisible();
  }

  async next() {
    const reporterInfo = this.page.getByRole('heading', { name: 'Reporter Information', level: 2 });
    await expect(async () => {
      if (await reporterInfo.isVisible()) return;
      await this.page.getByRole('button', { name: 'Agree and Continue' }).click();
      await expect(reporterInfo).toBeVisible({ timeout: 4_000 });
    }).toPass({ timeout: 20_000, intervals: [1_000, 2_000] });
  }

  async cancel() {
    await this.page
      .getByRole('link', { name: /^(Back|Cancel)$/ })
      .click();
  }
}
