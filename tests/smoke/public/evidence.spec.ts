import { expect, Page, test } from '@playwright/test';
import path from 'path';
import { openIntakeStep } from '../../../helpers/public/openIntakeStep';

test.describe.configure({ mode: 'serial' });

async function openEvidence(page: Page) {
  return openIntakeStep(page, 'supportingDocuments');
}

const pdfName = 'AI_Summary_Valid_PDF.pdf';
const pdf = path.resolve(process.cwd(), 'test-data', 'files', pdfName);

test.describe('Evidence @public @intake', () => {
  test('TC-055 | User can continue without supporting evidence @smoke @public @intake', async ({ page }) => {
    const submit = await openEvidence(page); await submit.supportingDocuments.fill({ hasSupportingDocuments: 'No' }); await submit.supportingDocuments.next(); await submit.declarationAndConsent.verifyLoaded();
  });
  test('TC-057 | User can upload a PDF and continue to the current declaration @smoke @public @intake', async ({ page }) => {
    const submit = await openEvidence(page);
    await submit.supportingDocuments.fill({
      hasSupportingDocuments: 'Yes',
      filePaths: [pdf],
      fileDescriptions: ['Synthetic evidence upload.']
    });
    await submit.supportingDocuments.verifyFileUploaded(pdfName);
    await expect(page.locator('textarea[id^="evidence-description-"]')).toHaveValue('Synthetic evidence upload.');
    await submit.supportingDocuments.next();
    await submit.declarationAndConsent.verifyLoaded();
    await submit.declarationAndConsent.verifyAcknowledgementUnchecked();
    await submit.declarationAndConsent.acceptAcknowledgement();
    await submit.declarationAndConsent.verifyAcknowledgementChecked();
    await submit.declarationAndConsent.verifySubmitEnabled();
    await submit.declarationAndConsent.uncheckAcknowledgement();
    await submit.declarationAndConsent.verifyAcknowledgementUnchecked();
  });
  test('TC-060 | User can remove uploaded evidence before submission @regression @public @intake', async ({ page }) => {
    const submit = await openEvidence(page); await submit.supportingDocuments.fill({ hasSupportingDocuments: 'Yes', filePaths: [pdf] }); await submit.supportingDocuments.verifyFileUploaded(pdfName); await submit.supportingDocuments.removeFile(pdfName); await submit.supportingDocuments.verifyFileNotPresent(pdfName);
  });
  test('TC-062 | Evidence choice persists after Back navigation @regression @navigation @public @intake', async ({ page }) => {
    const submit = await openEvidence(page); await submit.supportingDocuments.fill({ hasSupportingDocuments: 'No' }); await submit.supportingDocuments.next(); await submit.declarationAndConsent.back(); await expect(page.getByRole('heading', { name: 'Supporting Documents', level: 2 })).toBeVisible(); await expect(page.getByRole('checkbox', { name: "I don't have any documents to upload" })).toBeChecked();
  });
});
