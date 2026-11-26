import { Page } from '@playwright/test';
import { CommunicationPage } from '../../../pages/staff/communication/CommunicationPage';

export class CommunicationFlow {
  constructor(private readonly page: Page) {}

  async run(message: string): Promise<void> {
    const communication = new CommunicationPage(this.page);
    await communication.openReporterCommunication();
    await communication.send(message);
    await communication.expectMessage(message);
  }
}
