import { test } from '@playwright/test';
import { ReportDetailsFactory } from '../../../data/factories/ReportDetailsFactory';
import { ReportingNoticePage } from '../../../pages/public/ReportingNoticePage';
import { SubmitReportPage } from '../../../pages/public/submit-report/SubmitReportPage';

test.describe.configure({ mode: 'serial' });

test.describe('Ordered public intake flow @smoke @public @intake', () => {
  test('INTAKE-FLOW-001 | completes every public intake step in order', async ({ page }) => {
    const submit = new SubmitReportPage(page);
    const notice = new ReportingNoticePage(page);

    await submit.open();
    await notice.verifyLoaded();
    await notice.next();

    await submit.reporterInfo.verifyLoaded();
    await submit.reporterInfo.fill({
      identityType: 'anonymous',
      relationshipToRsg: 'Employee'
    });
    await submit.reporterInfo.next();

    await submit.reportDetails.verifyLoaded();
    await submit.reportDetails.fill(ReportDetailsFactory.default());
    await submit.reportDetails.next();

    await submit.individualsInvolved.verifyLoaded();
    await submit.individualsInvolved.fill({ canIdentify: 'No' });
    await submit.individualsInvolved.next();

    await submit.entitiesInvolved.verifyLoaded();
    await submit.entitiesInvolved.fill({ canIdentify: 'No' });
    await submit.entitiesInvolved.next();

    await submit.previousReporting.verifyLoaded();
    await submit.previousReporting.fill({ previouslyReported: 'No' });
    await submit.previousReporting.next();

    await submit.supportingDocuments.verifyLoaded();
    await submit.supportingDocuments.fill({ hasSupportingDocuments: 'No' });
    await submit.supportingDocuments.next();

    await submit.declarationAndConsent.verifyLoaded();
    await submit.declarationAndConsent.acceptAcknowledgement();
    await submit.declarationAndConsent.verifyAcknowledgementChecked();
    await submit.declarationAndConsent.verifySubmitEnabled();
  });
});
