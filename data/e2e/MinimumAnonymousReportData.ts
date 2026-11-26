import type { SubmissionReportData } from './SubmissionReportData';

export const MinimumAnonymousReportData: SubmissionReportData = {
  reporter: {
    identityType: 'anonymous',
    relationshipToRsg: 'Employee'
  },
  reportDetails: {
    category: 'Conflict of interest - Commercial',
    incidentDescription:
      'A synthetic employee may have participated in a decision involving a related party.',
    awarenessMethod:
      'Observed directly during synthetic automation validation.',
    incidentDate: '2026-10-19',
    ongoing: 'No'
  },
  individualsInvolved: { canIdentify: 'No' },
  entitiesInvolved: {
    canIdentify: 'No',
  },
  supportingDocuments: { hasSupportingDocuments: 'No' },
  previousReporting: { previouslyReported: 'No' }
};
