import { expect, Page } from '@playwright/test';
import { getEnvironment } from '../../../config/environments';

export interface NewUserProfile {
  firstName: string;
  lastName: string;
  username: string;
  email: string;
  gender: 'Male' | 'Female';
  location: string;
  mobile: string;
}

export class UsersProfilesPage {
  constructor(private readonly page: Page) {}

  async open(): Promise<void> {
    const url = new URL(getEnvironment().staffUrl);
    url.hash = '/pages/Admin/Setting/users';
    await this.page.goto(url.toString());
    await expect(this.page.getByRole('button', { name: 'Add', exact: true })).toBeVisible();
  }

  async create(user: NewUserProfile): Promise<void> {
    await this.page.getByRole('button', { name: 'Add', exact: true }).click();
    const dialog = this.page.getByRole('dialog', { name: 'User', exact: true });
    for (const [placeholder, option] of [
      ['Select Auth Type', 'DB'],
      ['Select Login Profile', 'Default Profile Configuration'],
      ['Select Choose Gender', user.gender]
    ]) {
      await dialog.getByRole('combobox', { name: placeholder, exact: true }).click();
      await this.page.getByRole('option', { name: option, exact: true }).click();
    }
    for (const [name, value] of [
      ['First Name', user.firstName], ['Last Name', user.lastName],
      ['User Name', user.username], ['Email', user.email],
      ['Location Name', user.location], ['Mobile', user.mobile]
    ]) {
      await dialog.getByRole('textbox', { name, exact: true }).fill(value);
    }

    // This date control only commits a value when a calendar date is selected.
    await dialog.getByRole('combobox', { name: 'Enter Expiration Date', exact: true }).click();
    const calendar = this.page.locator('.p-datepicker-panel');
    await calendar.locator('.p-datepicker-select-year').click();
    for (let attempts = 0; attempts < 20; attempts++) {
      const year = calendar.getByText('2030', { exact: true });
      if (await year.isVisible()) break;
      const years = await calendar.locator('.p-datepicker-year').allTextContents();
      if (!years.length) throw new Error('Calendar year choices were not found.');
      const direction = Number(years[0].trim()) > 2030 ? 'prev' : 'next';
      await calendar.locator(`.p-datepicker-${direction}-button`).click();
    }
    await calendar.getByText('2030', { exact: true }).click();
    await calendar.getByText('Dec', { exact: true }).click();
    await calendar.getByText('31', { exact: true }).click();
    await expect(dialog.getByRole('combobox', { name: 'Enter Expiration Date', exact: true }))
      .toHaveValue('2030-12-31');
    await dialog.getByRole('button', { name: 'Save', exact: true }).click();
    const result = this.page.getByRole('dialog', { name: 'Saved!', exact: true });
    await expect(result, `Creation failed for ${user.username}`).toBeVisible({ timeout: 30_000 });
    await expect(result).toContainText('Employee added successfully');
    await result.getByRole('button', { name: 'Close', exact: true }).click();
    await expect(dialog).toBeHidden();
  }
}
