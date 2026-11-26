import {
  expect,
  Page
} from '@playwright/test';

import {
  Routes
} from '../../../config/urls';

import {
  FollowUpCredentials
} from '../../../models/public/FollowUpCredentials';

export class FollowUpAccessPage {

  constructor(
    private readonly page: Page
  ) { }

  // ==========================================================
  // OPEN FOLLOW-UP PAGE
  // ==========================================================

  async open(): Promise<void> {

    await this.page.goto(
      Routes.public.followUp
    );

    await this.verifyLoaded();
  }

  // ==========================================================
  // VERIFY PAGE LOADED
  // ==========================================================

  async verifyLoaded(): Promise<void> {

    await expect(
      this.page.getByRole('heading', {
        name: 'Follow Up on a Report',
        level: 1
      })
    ).toBeVisible();

    await expect(
      this.page.getByLabel(
        /^Reference Number\s*\*?$/,
        {
          exact: true
        }
      )
    ).toBeVisible();

    await expect(
      this.page.getByLabel(
        /^Access Code\s*\*?$/,
        {
          exact: true
        }
      )
    ).toBeVisible();

    await expect(
      this.page.getByRole('button', {
        name: 'Access My Report',
        exact: true
      })
    ).toBeVisible();
  }

  // ==========================================================
  // FILL REFERENCE NUMBER
  // ==========================================================

  async fillReferenceNumber(
    referenceNumber: string
  ): Promise<void> {

    const referenceInput =
      this.page.getByLabel(
        /^Reference Number\s*\*?$/,
        {
          exact: true
        }
      );

    await expect(
      referenceInput
    ).toBeVisible();

    await referenceInput.fill(
      referenceNumber
    );

    await expect(
      referenceInput
    ).toHaveValue(
      referenceNumber
    );
  }

  // ==========================================================
  // FILL ACCESS CODE / PIN
  // ==========================================================

  async fillAccessKey(
    accessKey: string
  ): Promise<void> {

    const accessKeyInput =
      this.page.getByLabel(
        /^Access Code\s*\*?$/,
        {
          exact: true
        }
      );

    await expect(
      accessKeyInput
    ).toBeVisible();

    await accessKeyInput.fill(
      accessKey
    );

    await expect(
      accessKeyInput
    ).toHaveValue(
      accessKey
    );
  }

  // ==========================================================
  // VERIFY ENTERED CREDENTIALS
  //
  // Never log the Access Key / PIN.
  // ==========================================================

  async verifyCredentialsEntered(
    credentials: FollowUpCredentials
  ): Promise<void> {

    const referenceInput =
      this.page.getByLabel(
        /^Reference Number\s*\*?$/,
        {
          exact: true
        }
      );

    const accessKeyInput =
      this.page.getByLabel(
        /^Access Code\s*\*?$/,
        {
          exact: true
        }
      );

    await expect(
      referenceInput
    ).toHaveValue(
      credentials.referenceNumber
    );

    await expect(
      accessKeyInput
    ).toHaveValue(
      credentials.pin
    );
  }

  // ==========================================================
  // ACCESS REPORT
  // ==========================================================

  async clickAccessMyCase(): Promise<void> {

    const accessButton =
      this.page.getByRole('button', {
        name: 'Access My Report',
        exact: true
      });

    await expect(
      accessButton
    ).toBeVisible();

    await expect(
      accessButton
    ).toBeEnabled();

    await accessButton.click();
  }

  // ==========================================================
  // COMPLETE ACCESS
  // ==========================================================

  async access(
    credentials: FollowUpCredentials
  ): Promise<void> {

    await this.fillReferenceNumber(
      credentials.referenceNumber
    );

    await this.fillAccessKey(
      credentials.pin
    );

    await this.verifyCredentialsEntered(
      credentials
    );

    await this.clickAccessMyCase();
  }
}
