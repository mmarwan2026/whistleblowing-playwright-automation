import type { ReportData } from '../../models/public/ReportData';

const maxText = `MAXIMUM-INPUT-${'Lorem ipsum validation text '.repeat(8)}`;

export const MaxAnonymousReportData: ReportData = {
  reporter: {
    identityType: 'anonymous',
    relationshipToRsg: 'Employee'
  },
  reportDetails: {
    category: 'Conflict of interest - Commercial',
    incidentDescription: maxText,
    policyReference: maxText,
    awarenessMethod: maxText,
    location: maxText,
    incidentDate: '2026-09-01',
    ongoing: 'No'
  },
  individualsInvolved: {
    canIdentify: 'Yes',
    individuals: [{
      fullName: maxText,
      jobTitle: maxText,
      companyName: maxText,
      departmentName: maxText,
      emailAddress: 'max.input.person@example.test',
      phoneNumber: '0500000000',
      roleInReportedMatter: 'Alleged Perpetrator'
    }, {
      fullName: maxText,
      jobTitle: maxText,
      companyName: maxText,
      departmentName: maxText,
      roleInReportedMatter: 'Witness'
    }]
  },
  entitiesInvolved: {
    canIdentify: 'Yes',
    entities: [{ entityName: maxText, relationshipToReportedMatter: 'Subject of the Report' }]
  },
  supportingDocuments: {
    hasSupportingDocuments: 'Yes',
    filePaths: ['data/files/AI_Summary_Valid_PDF.pdf'],
    fileDescriptions: [maxText]
  },
  previousReporting: {
    previouslyReported: 'Yes',
    reportingChannel: 'platform',
    hasSystemReference: 'No',
    reportingDate: '2026-08-01'
  },
  declarationAndConsent: {
    acknowledged: true
  }
};

