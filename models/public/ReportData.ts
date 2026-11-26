import {
  ReporterInfoData
} from './ReporterData';

import {
  IndividualsInvolvedData
} from './IndividualsInvolvedData';

import {
  EntitiesInvolvedData
} from './EntitiesInvolvedData';

import {
  SupportingDocumentsData
} from './SupportingDocumentsData';

import {
  PreviousReportingData
} from './PreviousReportingData';

import {
  DeclarationAndConsentData
} from './DeclarationAndConsentData';

import {
  ReportDetailsData
} from './ReportDetailsData';


export interface ReportData {

  reporter:
  ReporterInfoData;

  /** Canonical data shape for the current public Report Details UI. */
  reportDetails:
  ReportDetailsData;

  individualsInvolved:
  IndividualsInvolvedData;

  // Current UI step 4 - Entities Involved
  entitiesInvolved:
  EntitiesInvolvedData;

  supportingDocuments:
  SupportingDocumentsData;

  previousReporting:
  PreviousReportingData;

  declarationAndConsent:
  DeclarationAndConsentData;
}
