import type { SubmissionReportData } from './SubmissionReportData';

const e2eReporterEmail = 'o_Mohamed.Marwan@RedSeaGlobal.com';

export const FullIdentifiedReportData: SubmissionReportData = {
  reporter: {
    identityType: 'identified',
    firstName: 'Synthetic',
    lastName: 'Identified Reporter',
    company: 'Synthetic Test Company',
    department: 'Synthetic Quality Assurance',
    position: 'Synthetic QA Engineer',
    phoneNumber: '+201000000001',
    countryCode: '+20',
    emailAddress: e2eReporterEmail
  },
  reportDetails: {
    category: 'Conflict of interest - Commercial',
    incidentDescription: 'Synthetic test data describes a safety protocol concern at a synthetic location.',
    policyReference: 'Synthetic Health and Safety Policy',
    awarenessMethod: 'Observed during synthetic automation validation.',
    location: 'Synthetic Test Site',
    incidentDate: '2026-09-01',
    ongoing: 'No'
  },
  individualsInvolved: {
    canIdentify: 'Yes',
    individuals: [{
      fullName: 'Synthetic Involved Person',
      jobTitle: 'Synthetic Maintenance Supervisor',
      companyName: 'Synthetic Test Company',
      departmentName: 'Synthetic Operations',
      emailAddress: 'involved.person@example.test',
      phoneNumber: '0500000004',
      roleInReportedMatter: 'Victim'
    }]
  },
  entitiesInvolved: {
    canIdentify: 'Yes',

    entities: [
      {
        entityName: 'Synthetic Test Company',
        relationshipToReportedMatter: 'Subject of the Report',
      },
    ],
  },
  supportingDocuments: {
    hasSupportingDocuments: 'Yes',
    filePaths: ['data/files/AI_Summary_Valid_PDF.pdf'],
    fileDescriptions: ['Synthetic supporting document for evidence-flow validation.']
  },
  previousReporting: {
    previouslyReported: 'Yes',
    reportingChannel: 'platform',
    hasSystemReference: 'No',
    reportingDate: '2026-08-01'
  }
};

export const FullIdentifiedAnotherChannelReportData: SubmissionReportData = {
  ...FullIdentifiedReportData,
  previousReporting: {
    previouslyReported: 'Yes',
    reportingChannel: 'anotherChannel',
    reportingChannelType: 'Email',
    reportedToDepartment: 'Synthetic Compliance',
    outcomeIfKnown: 'Synthetic review completed with corrective2 action tracked.',
    fullName: 'Synthetic Previous Reporter',
    jobTitle: 'Synthetic Compliance',
    companyName: 'Synthetic Previous Company',
    departmentName: 'Synthetic Compliance',
    countryCode: '+966',
    phoneNumber: '0500000002',
    emailAddress: 'previous.recipient@example.test'
  }
};

export const FullIdentifiedFirstTimeReportData: SubmissionReportData = {
  ...FullIdentifiedReportData,
  previousReporting: {
    previouslyReported: 'No'
  }
};
