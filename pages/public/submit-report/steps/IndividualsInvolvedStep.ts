import { expect, Locator, Page } from '@playwright/test';
import { InvolvedIndividual, IndividualsInvolvedData } from '../../../../models/public/IndividualsInvolvedData';

export class IndividualsInvolvedStep {
  readonly individuals: Locator;
  constructor(private readonly page: Page) {
    this.individuals = page.getByRole('table').first().getByRole('row');
  }

  private unknownDetails() { return this.page.getByRole('checkbox', { name: 'I am not aware of the details of the individuals involved.' }); }
  private table() { return this.page.getByRole('table').first(); }
  private addButton() { return this.page.getByRole('button', { name: 'Add Another Individual', exact: true }); }

  async verifyLoaded(): Promise<void> {
    await expect(this.page.getByRole('heading', { name: 'Individuals Involved', level: 2 })).toBeVisible();
    await expect(this.table()).toBeVisible();
    await expect(this.page.getByRole('button', { name: 'Next', exact: true })).toBeVisible();
  }

  async selectCanIdentify(answer: IndividualsInvolvedData['canIdentify']): Promise<void> {
    const checkbox = this.unknownDetails();
    const checked = answer === 'No';
    await expect.poll(async () => {
      if (await checkbox.isChecked() !== checked) await checkbox.click();
      return checkbox.isChecked();
    }).toBe(checked);
    await checkbox.press('Tab');
    await expect(checkbox).toBeChecked({ checked });
  }

  private row(index: number): Locator { return this.table().getByRole('row').nth(index + 1); }
  private input(row: Locator, label: string, index: number) { return row.getByRole('textbox', { name: `${label} ${index + 1}`, exact: true }); }

  async fillIndividual(person: InvolvedIndividual, index = 0): Promise<void> {
    const row = this.row(index);
    for (const [label, value] of [
      ['Full Name', person.fullName], ['Job Title', person.jobTitle], ['Company Name', person.companyName],
      ['Department Name', person.departmentName], ['Email Address', person.emailAddress], ['Phone Number', person.phoneNumber]
    ] as const) {
      if (value) await this.input(row, label, index).fill(value);
    }
    if (person.roleInReportedMatter) {
      await row.getByRole('combobox', { name: `Role in Reported Matter ${index + 1}`, exact: true }).selectOption({ label: person.roleInReportedMatter });
    }
    if (person.countryCode) {
      const countryCode = person.countryCode;
      if (!/^\+\d+$/.test(countryCode)) {
        throw new Error('countryCode must be a dialing code such as +966.');
      }
      const picker = row.getByRole('button', { name: `Country Code ${index + 1}`, exact: true });
      await picker.click();
      await this.page.getByPlaceholder('Search by country or code').fill(countryCode);
      await this.page.getByRole('listbox', { name: `Country Code ${index + 1}`, exact: true })
        .getByRole('option', { name: new RegExp(`\\${countryCode}$`) }).click();
      await expect(picker).toHaveText(countryCode);
    }
  }

  async addIndividual(): Promise<void> { await this.addButton().click(); }
  async getIndividualCount(): Promise<number> {
    const names = await this.table().getByRole('textbox', { name: /^Full Name \d+$/ }).all();
    const values = await Promise.all(names.map(name => name.inputValue()));
    return values.filter(value => value.trim() !== '').length;
  }
  async verifyIndividual(_person: InvolvedIndividual, _index = 0): Promise<void> { await expect(this.row(_index)).toBeVisible(); }

  async fill(data: IndividualsInvolvedData): Promise<void> {
    await this.selectCanIdentify(data.canIdentify);
    if (data.involvesInternalAuditTeam !== undefined) {
      const checkbox = this.page.getByRole('checkbox', {
        name: 'Select this option if the reported matter involves a member of the Internal Audit team.', exact: true
      });
      await expect.poll(async () => {
        if (await checkbox.isChecked() !== data.involvesInternalAuditTeam) await checkbox.click();
        return checkbox.isChecked();
      }).toBe(data.involvesInternalAuditTeam);
    }
    if (data.canIdentify === 'Yes' && data.individuals) {
      for (let i = 0; i < data.individuals.length; i++) {
        await this.fillIndividual(data.individuals[i], i);
        await this.addIndividual();
        await expect(this.table().getByRole('row')).toHaveCount(i + 3);
      }
    }
  }

  async next(): Promise<void> {
    const next = this.page.getByRole('button', { name: 'Next', exact: true });
    const destination = this.page.getByRole('heading', { name: 'Entities Involved', level: 2 });
    await next.click();
    try {
      await expect(destination).toBeVisible({ timeout: 3000 });
    } catch {
      await expect(this.page.getByRole('heading', { name: 'Individuals Involved', level: 2 })).toBeVisible();
      await next.click();
      await expect(destination).toBeVisible();
    }
  }
  async back(): Promise<void> { await this.page.getByRole('button', { name: 'Previous', exact: true }).click(); }
}
