import { expect, Locator, Page } from '@playwright/test';
import { EntityInvolved, EntitiesInvolvedData } from '../../../../models/public/EntitiesInvolvedData';

export class EntitiesInvolvedStep {
  readonly entities: Locator;
  constructor(private readonly page: Page) {
    this.entities = page.getByRole('table').first().getByRole('row');
  }

  private table() { return this.page.getByRole('table').first(); }
  private unknownDetails() { return this.page.getByRole('checkbox', { name: 'I am not aware of the details of the entities involved.' }); }
  private addButton() { return this.page.getByRole('button', { name: 'Add Another Entity', exact: true }); }
  private row(index: number) { return this.table().getByRole('row').nth(index + 1); }

  async verifyLoaded(): Promise<void> {
    await expect(this.page.getByRole('heading', { name: 'Entities Involved', level: 2 })).toBeVisible();
    await expect(this.table()).toBeVisible();
    await expect(this.page.getByRole('button', { name: 'Next', exact: true })).toBeVisible();
  }

  async selectCanIdentify(answer: EntitiesInvolvedData['canIdentify']): Promise<void> {
    const checkbox = this.unknownDetails();
    if (answer === 'No' && !(await checkbox.isChecked())) await checkbox.click();
    if (answer === 'Yes' && await checkbox.isChecked()) await checkbox.click();
    if (answer === 'No') await expect(checkbox).toBeChecked();
    if (answer === 'Yes') await expect(checkbox).not.toBeChecked();
  }

  async addEntity(): Promise<void> { await this.addButton().click(); }
  async enterEntityName(index: number, name: string): Promise<void> {
    await this.row(index).getByRole('textbox', { name: `Entity Name ${index + 1}`, exact: true }).fill(name);
  }
  async getEntityCount(): Promise<number> {
    const names = await this.table().getByRole('textbox', { name: /^Entity Name \d+$/ }).all();
    const values = await Promise.all(names.map(field => field.inputValue()));
    return values.filter(value => value.trim()).length;
  }
  async verifyEntityName(indexOrName: number | string, nameOrIndex: string | number = 0): Promise<void> {
    const index = typeof indexOrName === 'number' ? indexOrName : Number(nameOrIndex);
    const name = typeof indexOrName === 'string' ? indexOrName : String(nameOrIndex);
    await expect(this.row(index)).toContainText(name);
  }

  async fill(data: EntitiesInvolvedData): Promise<void> {
    await this.selectCanIdentify(data.canIdentify);
    if (data.canIdentify === 'Yes' && data.entities) {
      for (let i = 0; i < data.entities.length; i++) {
        await this.row(i).getByRole('textbox', { name: `Entity Name ${i + 1}`, exact: true }).fill(data.entities[i].entityName);
        await this.row(i).getByRole('combobox', { name: `How is this entity related to the reported matter? ${i + 1}`, exact: true }).selectOption({ label: data.entities[i].relationshipToReportedMatter });
        await this.addEntity();
      }
    }
  }

  async next(): Promise<void> {
    const next = this.page.getByRole('button', { name: 'Next', exact: true });
    const destination = this.page.getByRole('heading', { name: 'Previous Reporting', level: 2 });
    await next.click();
    try {
      await expect(destination).toBeVisible({ timeout: 3000 });
    } catch {
      await expect(this.page.getByRole('heading', { name: 'Entities Involved', level: 2 })).toBeVisible();
      await next.click();
      await expect(destination).toBeVisible();
    }
  }
  async back(): Promise<void> { await this.page.getByRole('button', { name: 'Previous', exact: true }).click(); }
}
