import type { ReportData } from '../../models/public/ReportData';

// Also used as the base fixture for the similarity benchmarks, which need ReportData.
export const FullAnonymousReportData: ReportData = {
    reporter: {
        identityType: 'anonymous',
        relationshipToRsg: 'Employee'
    },

    reportDetails: {
        category: 'Conflict of interest - Commercial',
        incidentDescription:
            'Synthetic QA report: a procurement employee participated in a supplier selection without disclosing a personal relationship with the supplier owner.',
        policyReference: 'Synthetic Conflict of Interest Policy, supplier relationship disclosure requirements.',
        awarenessMethod:
            'Reviewed synthetic supplier evaluation records and observed the selection meeting during QA validation.',
        location: 'Synthetic Procurement Office',
        incidentDate: '2026-09-01',
        ongoing: 'No'
    },

    individualsInvolved: {
        canIdentify: 'Yes',
        involvesInternalAuditTeam: false,
        individuals: [
            {
                fullName: 'Synthetic Alleged Perpetrator',
                jobTitle: 'Synthetic Procurement Manager',
                companyName: 'Synthetic Test Company',
                departmentName: 'Synthetic Procurement',
                emailAddress: 'alleged.perpetrator@example.test',
                phoneNumber: '0500000000',
                countryCode: '+966',
                roleInReportedMatter: 'Alleged Perpetrator'
            },
            {
                fullName: 'Synthetic Witness',
                jobTitle: 'Synthetic Procurement Analyst',
                companyName: 'Synthetic Test Company',
                departmentName: 'Synthetic Procurement',
                emailAddress: 'witness@example.test',
                phoneNumber: '0500000001',
                countryCode: '+966',
                roleInReportedMatter: 'Witness'
            }
        ]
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
        fileDescriptions: [
            'Synthetic supporting document used to validate the evidence upload flow.'
        ]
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

export const FullAnonymousAnotherChannelReportData: ReportData = {
    ...FullAnonymousReportData,
    previousReporting: {
        previouslyReported: 'Yes',
        reportingChannel: 'anotherChannel',
        reportingChannelType: 'Email',
        reportedToDepartment: 'Synthetic Compliance',
        outcomeIfKnown: 'Synthetic review completed with corrective action tracked.',
        fullName: 'Synthetic Previous Reporter',
        jobTitle: 'Synthetic Compliance Officer',
        companyName: 'Synthetic Previous Company',
        departmentName: 'Synthetic Compliance',
        countryCode: '+966',
        phoneNumber: '0500000002',
        emailAddress: 'previous.recipient@example.test'
    }
};

export const FullAnonymousFirstTimeReportData: ReportData = {
    ...FullAnonymousReportData,
    previousReporting: {
        previouslyReported: 'No'
    }
};
