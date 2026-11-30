import { expect, test, Page } from '@playwright/test';

import { FullIdentifiedReportData } from '../../data/e2e/FullIdentifiedReportData';
import { ReportingNoticePage } from '../../pages/public/ReportingNoticePage';
import { SubmitReportPage } from '../../pages/public/submit-report/SubmitReportPage';
import { submitAndValidate } from '../../helpers/public/submitReportAssertions';

const allowedFiles = [
  'AI_Summary_Valid_PNG.png',
  'AI_Summary_Valid_document.doc',
  'AI_Summary_Valid_document.docx',
  'AI_Summary_Valid_GIF.gif',
  'AI_Summary_Valid_JPG.jpg',
  'AI_Summary_Valid_JPEG.jpeg',
  'AI_Summary_Valid_MPG.mpg',
  'AI_Summary_Valid_MPEG.mpeg',
  'AI_Summary_Valid_MP3.mp3',
  'AI_Summary_Valid_PDF.pdf',
  'AI_Summary_Valid_PPT.ppt',
  'AI_Summary_Valid_PPTX.pptx',
  'AI_Summary_Valid_TXT.txt',
  'AI_Summary_Valid_XLS.xls',
  'AI_Summary_Valid_XLSX.xlsx',
  'AI_Summary_Valid_WAV.wav',
  'AI_Summary_Valid_CSV.csv',
  'AI_Summary_Valid_MP4.mp4',
  'AI_Summary_Valid_WEBM.webm',
  'AI_Summary_Valid_MOV.mov',
  'AI_Summary_Valid_3GP.3gp',
  'AI_Summary_Valid_HEIC.heic',
  'AI_Summary_Valid_HEIF.heif',
  'AI_Summary_Valid_ODP.odp',
  'AI_Summary_Valid_ODS.ods',
  'AI_Summary_Valid_ODT.odt',
  'AI_Summary_Valid_OGG.ogg',
  'AI_Summary_Valid_TIF.tif',
  'AI_Summary_Valid_TIFF.tiff',
  'AI_Summary_Valid_ZIP.zip'
] as const;

async function openSupportingDocumentsStep(page: Page): Promise<SubmitReportPage> {
  const submit = new SubmitReportPage(page);
  const notice = new ReportingNoticePage(page);
  const data = FullIdentifiedReportData;

  await submit.open();
  await notice.verifyLoaded();
  await notice.next();
  await submit.reporterInfo.fill(data.reporter);
  await submit.reporterInfo.next();
  await submit.reportDetails.fill(data.reportDetails!);
  await submit.reportDetails.next();
  await submit.individualsInvolved.fill(data.individualsInvolved);
  await submit.individualsInvolved.next();
  await submit.entitiesInvolved.fill(data.entitiesInvolved);
  await submit.entitiesInvolved.next();
  await submit.previousReporting.fill(data.previousReporting);
  await submit.previousReporting.next();
  await submit.supportingDocuments.verifyLoaded();
  return submit;
}

test.describe('Identified Evidence File-Type Coverage - E2E', () => {
  for (const [index, fileName] of allowedFiles.entries()) {
    test(
      `E2E-020-${String(index + 1).padStart(2, '0')} | Allowed evidence file type ${fileName} @e2e @public @intake`,
      async ({ page }, testInfo) => {
        test.setTimeout(120_000);
        const submit = await openSupportingDocumentsStep(page);
        const filePath = `data/files/${fileName}`;
        const description = `Synthetic allowed file description for ${fileName}.`;

        await submit.supportingDocuments.fill({
          hasSupportingDocuments: 'Yes',
          filePaths: [filePath],
          fileDescriptions: [description]
        });

        await submit.supportingDocuments.verifyFileUploaded(fileName);
        await expect(page.locator('textarea[id^="evidence-description-"]'))
          .toHaveCount(1);
        await expect(page.locator('textarea[id^="evidence-description-"]'))
          .toHaveValue(description);

        await test.step('Complete declaration and submit the report', async () => {
          await submit.supportingDocuments.next();
          await submit.declarationAndConsent.verifyLoaded();
          await submit.declarationAndConsent.acceptAcknowledgement();
          const result = await submitAndValidate(page, submit, `E2E-020-${String(index + 1).padStart(2, '0')}`);
          testInfo.annotations.push({ type: 'submitted-file', description: fileName });
          testInfo.annotations.push({ type: 'reference', description: result.reference });
          console.log(`[${fileName}] Submitted report: ${result.reference}`);
        });
      }
    );
  }

});
