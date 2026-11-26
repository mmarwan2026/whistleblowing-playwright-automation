import {
  expect,
  Page
} from '@playwright/test';

import {
  FollowUpMessage
} from '../../../models/public/FollowUpMessage';

export class FollowUpCommunicationPage {

  constructor(
    private readonly page: Page
  ) { }

  // ==========================================================
  // SEND MESSAGE
  // ==========================================================

  async sendMessage(
    message: FollowUpMessage
  ): Promise<void> {
    const editorFrame = this.page.locator('iframe').first();
    await expect(editorFrame).toBeVisible({ timeout: 30_000 });

    const messageInput = editorFrame
      .contentFrame()
      .locator('body[contenteditable="true"]');

    await expect(messageInput).toBeVisible({ timeout: 30_000 });
    await messageInput.fill('');
    await messageInput.pressSequentially(message.text);
    await expect(messageInput).toHaveText(message.text);
    await messageInput.press('Tab');

    // --------------------------------------------------------
    // OPTIONAL ATTACHMENT
    // --------------------------------------------------------

    if (message.attachmentPath) {

      const fileInput =
        this.page.locator(
          'input[type="file"]'
        );

      await fileInput.setInputFiles(
        message.attachmentPath
      );
    }

    // --------------------------------------------------------
    // SEND
    // --------------------------------------------------------

    const sendButton = this.page.getByRole('button', {
      name: 'Send Message',
      exact: true
    });

    await expect(
      sendButton
    ).toBeVisible();

    await expect(
      sendButton
    ).toBeEnabled();

    await sendButton.click();
  }

  // ==========================================================
  // VERIFY MESSAGE
  // ==========================================================

  async expectMessage(
    text: string
  ): Promise<void> {

    await expect(
      this.page.getByText(text, { exact: true })
    ).toBeVisible();
  }

  async expectSingleReporterMessage(text: string): Promise<void> {
    const exactMessage = this.page.getByText(text, { exact: true });
    await expect(exactMessage).toHaveCount(1);
    await expect(exactMessage).toHaveText(text);
    await expect(this.page.locator('.follow-mailbox-bubble--sender').filter({ has: exactMessage }))
      .toHaveCount(1);
  }
}
