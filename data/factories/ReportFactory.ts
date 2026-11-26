import type { ReportData } from '../../models/public/ReportData';

import {
  ReporterFactory
} from './ReporterFactory';

import { ReportDetailsFactory } from './ReportDetailsFactory';

export class ReportFactory {

  // ==========================================================
  // ANONYMOUS - MINIMUM VALID REPORT
  //
  // Used by lifecycle / orchestration tests where the purpose
  // is not to test every optional intake field.
  // ==========================================================

  static anonymous(): ReportData {
    const reportDetails = ReportDetailsFactory.default();

    return {

      // ------------------------------------------------------
      // REPORTER
      // ------------------------------------------------------

      reporter:
        ReporterFactory.anonymousEmployee(),

      reportDetails,

      // ------------------------------------------------------
      // PERSON(S) INVOLVED
      // ------------------------------------------------------

      individualsInvolved: {
        canIdentify: 'No'
      },
      entitiesInvolved: {
        canIdentify: 'No',
      },

      // ------------------------------------------------------
      // EVIDENCE
      // ------------------------------------------------------

      supportingDocuments: {
        hasSupportingDocuments: 'No'
      },

      // ------------------------------------------------------
      // PREVIOUS REPORTING
      // ------------------------------------------------------

      previousReporting: {
        previouslyReported: 'No'
      },

      // ------------------------------------------------------
      // DECLARATION
      // ------------------------------------------------------

      declarationAndConsent: {
        acknowledged: true
      }
    };
  }
}
