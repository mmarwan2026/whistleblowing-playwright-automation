import { expect, Page } from '@playwright/test';

export class CommunicationPage {
  constructor(private readonly page: Page) {}

  private get taskDialog() {
    return this.page.locator('.task-edit-dialog:visible');
  }

  async openReporterCommunication(): Promise<void> {
    const tab = this.taskDialog.getByRole('tab', {
      name: 'Reporter Communication',
      exact: true,
    });

    await expect(tab, 'Reporter Communication tab should exist').toHaveCount(1);
    await expect(tab).toBeVisible();
    await tab.click();
    await expect(tab).toHaveAttribute('aria-selected', 'true');
  }

  async send(text: string): Promise<void> {
    const editorFrame = this.taskDialog.locator('iframe').first();
    await expect(editorFrame, 'Reporter communication editor should be visible')
      .toBeVisible({ timeout: 30_000 });

    const messageInput = editorFrame
      .contentFrame()
      .locator('body[contenteditable="true"]');

    await expect(messageInput).toBeVisible({ timeout: 30_000 });
    await messageInput.fill('');
    await messageInput.pressSequentially(text);
    await expect(messageInput).toHaveText(text);
    await messageInput.press('Tab');

    const sendButton = this.taskDialog.getByRole('button', {
      name: 'Send Message',
      exact: true,
    });

    await expect(sendButton).toBeVisible();
    await expect(sendButton).toBeEnabled();
    await sendButton.click();
  }

  async expectMessage(text: string): Promise<void> {
    const message = this.taskDialog.getByText(text, { exact: true });
    await expect(message).toHaveCount(1);
    await expect(message).toBeVisible();
  }
}
