import { test } from '../../../../fixtures/leadAapa.fixture';
import { openWorkspaceTask } from '../../../../flows/staff/leadAapaPreparation';
import { CommunicationFlow } from '../../../../flows/staff/communication/CommunicationFlow';
import { LoginPage } from '../../../../pages/staff/LoginPage';

test('Lead Investigator report communication @regression @staff @communication', async ({ page, leadCase }) => {
  test.setTimeout(180_000);

  const username = process.env.LEAD_INVESTIGATOR_USERNAME;
  const password = process.env.LEAD_INVESTIGATOR_PASSWORD;
  test.skip(!username || !password, 'Lead Investigator credentials are required.');

  const login = new LoginPage(page);
  await login.open();
  await login.login(username!, password!);
  await openWorkspaceTask(page, leadCase.caseId);

  const message = `Synthetic staff report communication for ${leadCase.caseId}`;
  await new CommunicationFlow(page).run(message);
});
