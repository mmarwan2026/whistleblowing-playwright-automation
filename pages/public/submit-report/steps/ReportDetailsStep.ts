import { expect, Page } from '@playwright/test';
import { ReportDetailsData } from '../../../../models/public/ReportDetailsData';

export class ReportDetailsStep {
  constructor(private readonly page: Page) {}

  private category() {
    return this.page.locator('button#subcategory');
  }

  private incidentDescription() {
    return this.page.locator('#incidentdescrip');
  }

  private policyReference() {
    return this.page.locator('#whatrulepolicyo');
  }

  private awarenessMethod() {
    return this.page.locator('#howdidyoubecome');
  }

  private location() {
    return this.page.locator('#incidentlocatio');
  }

  private incidentDate() {
    return this.page.locator('#incidentdate');
  }

  async verifyLoaded(): Promise<void> {
    await expect(this.page.getByRole('heading', { name: 'Report Details', level: 2 })).toBeVisible();
    await expect(this.category()).toBeVisible();
    await expect(this.category()).toBeEnabled();
    await expect(this.incidentDescription()).toBeVisible();
    await expect(this.awarenessMethod()).toBeVisible();
    await expect(this.incidentDate()).toBeVisible();
    await expect(this.page.getByRole('radio', { name: 'Yes', exact: true })).toBeVisible();
    await expect(this.page.getByRole('radio', { name: 'No', exact: true })).toBeVisible();
    await expect(this.page.getByRole('radio', { name: 'Unsure', exact: true })).toBeVisible();
  }

  async fill(data: ReportDetailsData): Promise<void> {
    await expect(this.category()).toBeEnabled();
    if (!(await this.category().innerText()).includes(data.category)) {
      const clear = this.category().getByRole('button', { name: 'Clear selection', exact: true });
      if (await clear.isVisible()) await clear.click();
      const option = this.page.getByRole('option', { name: data.category, exact: true });
      // The form can rerender after the preceding step saves. Reopen only
      // when that rerender has closed the list; never retry a submission.
      await expect(async () => {
        if ((await this.category().innerText()).includes(data.category)) return;
        if ((await this.category().getAttribute('aria-expanded')) !== 'true') await this.category().click();
        await expect(option).toBeVisible({ timeout: 1000 });
        await option.click({ timeout: 1000 });
        await expect(this.category()).toContainText(data.category, { timeout: 1000 });
      }).toPass({ timeout: 15000, intervals: [250, 500, 1000] });
    }
    await expect(this.category()).toContainText(data.category);
    await this.incidentDescription().fill(data.incidentDescription);
    if (data.policyReference) await this.policyReference().fill(data.policyReference);
    await this.awarenessMethod().fill(data.awarenessMethod);
    if (data.location) await this.location().fill(data.location);
    await this.incidentDate().fill(data.incidentDate);
    await this.page.getByRole('radio', { name: data.ongoing, exact: true }).click();
  }

  async next(): Promise<void> {
    await this.page.getByRole('button', { name: 'Next', exact: true }).click();
    await expect(this.page.getByRole('heading', { name: 'Individuals Involved', level: 2 })).toBeVisible();
  }

  async back(): Promise<void> {
    await this.page.getByRole('button', { name: 'Previous', exact: true }).click();
    await expect(this.page.getByRole('heading', { name: 'Reporter Information', level: 2 })).toBeVisible();
  }
}
