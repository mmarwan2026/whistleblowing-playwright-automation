import { Page } from '@playwright/test';
import { resolveRoute, Routes } from '../../../config/urls';

import { ReporterInfoStep } from './steps/ReporterInfoStep';
import { ReportDetailsStep } from './steps/ReportDetailsStep';
import { IndividualsInvolvedStep } from './steps/IndividualsInvolvedStep';
import { EntitiesInvolvedStep } from './steps/EntitiesInvolvedStep';
import { PreviousReportingStep } from './steps/PreviousReportingStep';
import { SupportingDocumentsStep } from './steps/SupportingDocumentsStep';
import { DeclarationAndConsentStep } from './steps/DeclarationAndConsentStep';

export class SubmitReportPage {
  readonly reporterInfo: ReporterInfoStep;
  readonly reportDetails: ReportDetailsStep;
  readonly individualsInvolved: IndividualsInvolvedStep;
  readonly entitiesInvolved: EntitiesInvolvedStep;
  readonly previousReporting: PreviousReportingStep;
  readonly supportingDocuments: SupportingDocumentsStep;
  readonly declarationAndConsent: DeclarationAndConsentStep;

  constructor(private readonly page: Page) {
    this.reporterInfo =
      new ReporterInfoStep(page);

    this.reportDetails =
      new ReportDetailsStep(page);

    this.individualsInvolved =
      new IndividualsInvolvedStep(page);

    this.entitiesInvolved =
      new EntitiesInvolvedStep(page);

    this.previousReporting =
      new PreviousReportingStep(page);

    this.supportingDocuments =
      new SupportingDocumentsStep(page);

    this.declarationAndConsent =
      new DeclarationAndConsentStep(page);
  }

  async open(): Promise<void> {
    await this.page.goto(resolveRoute(Routes.public.home), { waitUntil: 'domcontentloaded' });
    await this.page.getByRole('link', { name: /start a new report/i }).click();
  }
}
