import { expect, Page } from '@playwright/test';
import { PreviousReportingData } from '../../../../models/public/PreviousReportingData';

export type PreviousReportingOption = 'platform' | 'anotherChannel' | 'none';
const OPTIONS = {
  none: 'No, this is the first time I am reporting this matter.',
  platform: 'Yes, through this whistleblowing platform.',
  anotherChannel: 'Yes, through another reporting channel (e.g., line management, Human Resources, or Compliance).'
};

export class PreviousReportingStep {
  constructor(private readonly page: Page) {}

  async verifyLoaded(): Promise<void> {
    await expect(this.page.getByRole('heading', { name: 'Previous Reporting', level: 2 })).toBeVisible();
    await expect(this.page.locator('main p').filter({ hasText: /Has this matter previously been reported/ })).toBeVisible();
    for (const name of Object.values(OPTIONS)) await expect(this.page.getByRole('radio', { name, exact: true })).toBeVisible();
  }

  async selectReportingOption(option: PreviousReportingOption): Promise<void> {
    const radio = this.page.getByRole('radio', { name: OPTIONS[option], exact: true });
    await radio.click();
    await expect(radio).toBeChecked();
  }
  async selectPreviouslyReported(answer: 'Yes' | 'No'): Promise<void> {
    await this.selectReportingOption(answer === 'Yes' ? 'platform' : 'none');
  }
  async verifySystemReferenceQuestionVisible(): Promise<void> {
    await expect(this.page.getByRole('radio', { name: 'Yes', exact: true })).toBeVisible();
  }
  async selectSystemReferenceAnswer(answer: 'Yes' | 'No'): Promise<void> {
    const radio = this.page.getByRole('radio', { name: answer, exact: true });
    await radio.click();
    await expect(radio).toBeChecked();
  }
  async verifyReferenceNumberVisible(): Promise<void> { await expect(this.page.locator('#referencenumber')).toBeVisible(); }
  async fillReferenceNumber(value: string): Promise<void> { await this.page.locator('#referencenumber').fill(value); }
  async selectReportingChannelType(value: string): Promise<void> {
    await this.page.locator('#throughwhichchannelwasthematterspreviouslyreported').selectOption({ label: value });
  }
  async fillReportedToDepartment(value: string): Promise<void> {
    await this.page.locator('#whichdepartmentfunctionorteamreceivedthereport').fill(value);
  }
  async fillOutcome(value: string): Promise<void> { await this.page.locator('#outcomeifknown').fill(value); }
  async verifyToWhomVisible(): Promise<void> { await expect(this.page.getByText('To whom was the matter(s) reported?', { exact: true })).toBeVisible(); }
  async verifyReportingDateVisible(): Promise<void> { await expect(this.page.locator('#dateofreporting')).toBeVisible(); }
  async fillReportingDate(value: string): Promise<void> { await this.page.locator('#dateofreporting').fill(value); }

  async fill(data: PreviousReportingData): Promise<void> {
    await this.selectReportingOption(data.previouslyReported === 'No' ? 'none' : data.reportingChannel ?? 'platform');
    if (data.previouslyReported === 'No') return;
    if ((data.reportingChannel ?? 'platform') === 'platform') {
      if (!data.hasSystemReference) throw new Error('Select whether the previous report reference is available.');
      await this.selectSystemReferenceAnswer(data.hasSystemReference);
      if (data.hasSystemReference === 'Yes') {
        if (!data.referenceNumber) throw new Error('referenceNumber is required.');
        await this.fillReferenceNumber(data.referenceNumber);
      } else {
        if (!data.reportingDate) throw new Error('reportingDate is required.');
        await this.fillReportingDate(data.reportingDate);
      }
      return;
    }
    for (const [key, id] of [
      ['reportingChannelType', 'throughwhichchannelwasthematterspreviouslyreported'],
      ['reportedToDepartment', 'whichdepartmentfunctionorteamreceivedthereport'],
      ['outcomeIfKnown', 'outcomeifknown'], ['fullName', 'firstnameprevio'],
      ['jobTitle', 'positiondepartm'], ['companyName', 'companypreviousrep'],
      ['departmentName', 'departmentpreviousrep'],
      ['phoneNumber', 'phoneprevrep'], ['emailAddress', 'emailprevrep']
    ] as const) {
      const value = data[key];
      if (!value) throw new Error(`${key} is required for another reporting channel.`);
      const field = this.page.locator(`#${id}`);
      if (key === 'reportingChannelType') await field.selectOption({ label: value });
      else await field.fill(value);
    }
    if (data.countryCode) {
      const countryCode = data.countryCode;
      if (!/^\+\d+$/.test(countryCode)) throw new Error('countryCode must be a dialing code such as +966.');
      const picker = this.page.locator('#countrycodeprevrep');
      const search = this.page.getByPlaceholder('Search by country or code');
      await expect(async () => {
        if (!(await search.isVisible())) await picker.click();
        await expect(search).toBeVisible({ timeout: 2_000 });
      }).toPass({ timeout: 15_000, intervals: [500, 1_000] });
      await search.fill(countryCode);
      await this.page.getByRole('option', { name: new RegExp(`\\${countryCode}$`) }).click();
      await expect(picker).toContainText(countryCode);
    }
  }
  async next(): Promise<void> { await this.page.getByRole('button', { name: 'Next', exact: true }).click(); }
  async back(): Promise<void> { await this.page.getByRole('button', { name: 'Previous', exact: true }).click(); }
}
