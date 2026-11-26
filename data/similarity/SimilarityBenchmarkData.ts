import { ReportData } from '../../models/public/ReportData';
import { FullAnonymousReportData } from '../e2e/FullAnonymousReportData';

const runId = Date.now().toString();

/**
 * ============================================================
 * BASE REPORT
 * ============================================================
 */
export const SimilarityBaseReport: ReportData = {
    ...FullAnonymousReportData,

    reporter: {
        identityType: 'anonymous',
        relationshipToRsg: 'Employee'
    },

    reportDetails: {
        ...FullAnonymousReportData.reportDetails,
        category: 'Other',
        incidentDescription:
            `Employee performed maintenance work in a restricted area ` +
            `without using the required personal protective equipment. ` +
            `Test ${runId}.`,
        policyReference: 'Health, Safety & Environment Policy',
        awarenessMethod:
            'I became aware of the incident while observing maintenance activities.',
        location: 'Maintenance Area',
        incidentDate: '2026-09-01',
        ongoing: 'No'
    },

    individualsInvolved: {
        canIdentify: 'Yes',

        individuals: [
            {
                fullName:
                    `Ahmed Similarity ${runId}`,

                jobTitle:
                    'Maintenance Supervisor',

                companyName:
                    'Red Sea Global',

                departmentName:
                    'Maintenance',

                emailAddress:
                    `similarity.${runId}@example.com`,

                phoneNumber:
                    '0501234567',

                roleInReportedMatter:
                    'Victim'
            }
        ]
    },

    supportingDocuments: {
        hasSupportingDocuments: 'No'
    },

    previousReporting: {
        previouslyReported: 'No'
    },

    declarationAndConsent: {
        acknowledged: true
    }
};


/**
 * ============================================================
 * AI-SIM-001
 * EXACT DUPLICATE
 * ============================================================
 */
export const ExactDuplicateReport: ReportData = {
    ...SimilarityBaseReport,

    reporter: {
        ...SimilarityBaseReport.reporter
    },

    individualsInvolved: {
        ...SimilarityBaseReport.individualsInvolved
    },

    supportingDocuments: {
        ...SimilarityBaseReport.supportingDocuments
    },

    previousReporting: {
        ...SimilarityBaseReport.previousReporting
    },

    declarationAndConsent: {
        ...SimilarityBaseReport.declarationAndConsent
    }
};


/**
 * ============================================================
 * AI-SIM-002
 * SEMANTIC PARAPHRASE
 * ============================================================
 */
export const SemanticParaphraseReport: ReportData = {
    ...SimilarityBaseReport,

    reportDetails: {
        ...SimilarityBaseReport.reportDetails,

        incidentDescription:
            `Maintenance activities were carried out inside a restricted area ` +
            `while the worker was not wearing the mandatory safety equipment. ` +
            `Test ${runId}.`
    }
};


/**
 * ============================================================
 * AI-SIM-003
 * DIFFERENT PERSON - MULTIPLE ATTRIBUTES
 * ============================================================
 */
export const DifferentPersonReport: ReportData = {
    ...SimilarityBaseReport,

    individualsInvolved: {
        canIdentify: 'Yes',

        individuals: [
            {
                fullName:
                    `Mohamed Different ${runId}`,

                jobTitle:
                    'Finance Manager',

                companyName:
                    'Red Sea Global',

                departmentName:
                    'Finance',

                emailAddress:
                    `different.person.${runId}@example.com`,

                phoneNumber:
                    '0509999999',

                roleInReportedMatter:
                    'Victim'
            }
        ]
    }
};


/**
 * ============================================================
 * AI-SIM-004
 * NO PERSON
 * ============================================================
 */
export const NoPersonReport: ReportData = {
    ...SimilarityBaseReport,

    individualsInvolved: {
        canIdentify: 'No'
    }
};


/**
 * ============================================================
 * AI-SIM-005
 * DIFFERENT CATEGORY + SUBCATEGORY
 * ============================================================
 */
export const DifferentClassificationReport: ReportData = {
    ...SimilarityBaseReport,

    reportDetails: {
        ...SimilarityBaseReport.reportDetails,
        category: 'Conflict of Interest – HR'
    },
};


/**
 * ============================================================
 * AI-SIM-006
 * DIFFERENT CATEGORY
 * ============================================================
 */
export const DifferentSubcategoryReport: ReportData = {
    ...SimilarityBaseReport,

    reportDetails: {
        ...SimilarityBaseReport.reportDetails,
        category: 'Fraud'
    }
};


/**
 * ============================================================
 * AI-SIM-007
 * DIFFERENT TITLE ONLY
 * ============================================================
 */
export const DifferentTitleReport: ReportData = {
    ...SimilarityBaseReport,

    reportDetails: {
        ...SimilarityBaseReport.reportDetails,
        incidentDescription:
            `E2E Completely Different Incident Description ${runId}`
    }
};


/**
 * ============================================================
 * AI-SIM-008
 * DIFFERENT DESCRIPTION ONLY
 * ============================================================
 */
export const DifferentDescriptionReport: ReportData = {
    ...SimilarityBaseReport,

    reportDetails: {
        ...SimilarityBaseReport.reportDetails,

        incidentDescription:
            `A procurement employee reviewed supplier quotations and participated ` +
            `in a commercial evaluation involving an unrelated business process. ` +
            `Controlled AI similarity test ${runId}.`
    }
};


/**
 * ============================================================
 * AI-SIM-009
 * PERSON NAME DIFFERENT ONLY
 * ============================================================
 */
export const DifferentPersonNameReport: ReportData = {
    ...SimilarityBaseReport,

    individualsInvolved: {
        canIdentify: 'Yes',

        individuals:
            SimilarityBaseReport.individualsInvolved.individuals?.map(
                person => ({
                    ...person,

                    fullName:
                        `Mohamed Name Only ${runId}`
                })
            )
    }
};


/**
 * ============================================================
 * AI-SIM-010
 * PERSON EMAIL DIFFERENT ONLY
 * ============================================================
 */
export const DifferentPersonEmailReport: ReportData = {
    ...SimilarityBaseReport,

    individualsInvolved: {
        canIdentify: 'Yes',

        individuals:
            SimilarityBaseReport.individualsInvolved.individuals?.map(
                person => ({
                    ...person,

                    emailAddress:
                        `different.email.${runId}@example.com`
                })
            )
    }
};


/**
 * ============================================================
 * AI-SIM-011
 * PERSON PHONE DIFFERENT ONLY
 * ============================================================
 */
export const DifferentPersonPhoneReport: ReportData = {
    ...SimilarityBaseReport,

    individualsInvolved: {
        canIdentify: 'Yes',

        individuals:
            SimilarityBaseReport.individualsInvolved.individuals?.map(
                person => ({
                    ...person,

                    phoneNumber:
                        '0509999999'
                })
            )
    }
};


/**
 * ============================================================
 * AI-SIM-012
 * PERSON POSITION DIFFERENT ONLY
 * ============================================================
 */
export const DifferentPersonPositionReport: ReportData = {
    ...SimilarityBaseReport,

    individualsInvolved: {
        canIdentify: 'Yes',

        individuals:
            SimilarityBaseReport.individualsInvolved.individuals?.map(
                person => ({
                    ...person,

                    jobTitle:
                        'Finance Manager'
                })
            )
    }
};


/**
 * ============================================================
 * AI-SIM-013
 * PERSON COMPANY DIFFERENT ONLY
 * ============================================================
 */
export const DifferentPersonCompanyReport: ReportData = {
    ...SimilarityBaseReport,

    individualsInvolved: {
        canIdentify: 'Yes',

        individuals:
            SimilarityBaseReport.individualsInvolved.individuals?.map(
                person => ({
                    ...person,

                    companyName:
                        'Different Company'
                })
            )
    }
};


/**
 * ============================================================
 * AI-SIM-014
 * PERSON DEPARTMENT DIFFERENT ONLY
 * ============================================================
 */
export const DifferentPersonDepartmentReport: ReportData = {
    ...SimilarityBaseReport,

    individualsInvolved: {
        canIdentify: 'Yes',

        individuals:
            SimilarityBaseReport.individualsInvolved.individuals?.map(
                person => ({
                    ...person,

                    departmentName:
                        'Finance'
                })
            )
    }
};


/**
 * ============================================================
 * AI-SIM-015
 * PERSON ROLE DIFFERENT ONLY
 * ============================================================
 */
export const DifferentPersonRoleReport: ReportData = {
    ...SimilarityBaseReport,

    individualsInvolved: {
        canIdentify: 'Yes',

        individuals:
            SimilarityBaseReport.individualsInvolved.individuals?.map(
                person => ({
                    ...person,

                    roleInReportedMatter:
                        'Victim'
                })
            )
    }
};


/**
 * ============================================================
 * AI-SIM-016
 * EMAIL + PHONE DIFFERENT
 * ============================================================
 */
export const DifferentPersonContactReport: ReportData = {
    ...SimilarityBaseReport,

    individualsInvolved: {
        canIdentify: 'Yes',

        individuals:
            SimilarityBaseReport.individualsInvolved.individuals?.map(
                person => ({
                    ...person,

                    emailAddress:
                        `different.contact.${runId}@example.com`,

                    phoneNumber:
                        '0508888888'
                })
            )
    }
};


/**
 * ============================================================
 * AI-SIM-017
 * NAME + EMAIL + PHONE DIFFERENT
 * ============================================================
 */
export const DifferentPersonIdentityReport: ReportData = {
    ...SimilarityBaseReport,

    individualsInvolved: {
        canIdentify: 'Yes',

        individuals:
            SimilarityBaseReport.individualsInvolved.individuals?.map(
                person => ({
                    ...person,

                    fullName:
                        `Mohamed Identity ${runId}`,

                    emailAddress:
                        `different.identity.${runId}@example.com`,

                    phoneNumber:
                        '0507777701'
                })
            )
    }
};


/**
 * ============================================================
 * AI-SIM-018
 * NAME + POSITION DIFFERENT
 * ============================================================
 */
export const DifferentPersonNamePositionReport: ReportData = {
    ...SimilarityBaseReport,

    individualsInvolved: {
        canIdentify: 'Yes',

        individuals:
            SimilarityBaseReport.individualsInvolved.individuals?.map(
                person => ({
                    ...person,

                    fullName:
                        `Mohamed Name Position ${runId}`,

                    jobTitle:
                        'Finance Manager'
                })
            )
    }
};


/**
 * ============================================================
 * AI-SIM-019
 * NAME + DEPARTMENT DIFFERENT
 * ============================================================
 */
export const DifferentPersonNameDepartmentReport: ReportData = {
    ...SimilarityBaseReport,

    individualsInvolved: {
        canIdentify: 'Yes',

        individuals:
            SimilarityBaseReport.individualsInvolved.individuals?.map(
                person => ({
                    ...person,

                    fullName:
                        `Mohamed Name Department ${runId}`,

                    departmentName:
                        'Finance'
                })
            )
    }
};


/**
 * ============================================================
 * AI-SIM-020
 * POSITION + DEPARTMENT DIFFERENT
 * ============================================================
 */
export const DifferentPersonPositionDepartmentReport: ReportData = {
    ...SimilarityBaseReport,

    individualsInvolved: {
        canIdentify: 'Yes',

        individuals:
            SimilarityBaseReport.individualsInvolved.individuals?.map(
                person => ({
                    ...person,

                    jobTitle:
                        'Finance Manager',

                    departmentName:
                        'Finance'
                })
            )
    }
};


/**
 * ============================================================
 * AI-SIM-021
 * POSITION + COMPANY + DEPARTMENT DIFFERENT
 * ============================================================
 */
export const DifferentPersonEmploymentReport: ReportData = {
    ...SimilarityBaseReport,

    individualsInvolved: {
        canIdentify: 'Yes',

        individuals:
            SimilarityBaseReport.individualsInvolved.individuals?.map(
                person => ({
                    ...person,

                    jobTitle:
                        'Finance Manager',

                    companyName:
                        'Different Company',

                    departmentName:
                        'Finance'
                })
            )
    }
};


/**
 * ============================================================
 * AI-SIM-022
 * NAME + POSITION + DEPARTMENT DIFFERENT
 * ============================================================
 */
export const DifferentPersonNamePositionDepartmentReport: ReportData = {
    ...SimilarityBaseReport,

    individualsInvolved: {
        canIdentify: 'Yes',

        individuals:
            SimilarityBaseReport.individualsInvolved.individuals?.map(
                person => ({
                    ...person,

                    fullName:
                        `Mohamed NPD ${runId}`,

                    jobTitle:
                        'Finance Manager',

                    departmentName:
                        'Finance'
                })
            )
    }
};


/**
 * ============================================================
 * AI-SIM-023
 * NAME + POSITION + COMPANY + DEPARTMENT DIFFERENT
 * ============================================================
 */
export const DifferentPersonProfileReport: ReportData = {
    ...SimilarityBaseReport,

    individualsInvolved: {
        canIdentify: 'Yes',

        individuals:
            SimilarityBaseReport.individualsInvolved.individuals?.map(
                person => ({
                    ...person,

                    fullName:
                        `Mohamed Profile ${runId}`,

                    jobTitle:
                        'Finance Manager',

                    companyName:
                        'Different Company',

                    departmentName:
                        'Finance'
                })
            )
    }
};


/**
 * ============================================================
 * AI-SIM-024
 * ALL PERSON FIELDS DIFFERENT
 *
 * NOTE:
 * runId remains in the name.
 * This scenario produced Possible / Name Match in observation.
 * ============================================================
 */
export const CompletelyDifferentPersonReport: ReportData = {
    ...SimilarityBaseReport,

    individualsInvolved: {
        canIdentify: 'Yes',

        individuals:
            SimilarityBaseReport.individualsInvolved.individuals?.map(
                person => ({
                    ...person,

                    fullName:
                        `Completely Different ${runId}`,

                    jobTitle:
                        'Procurement Specialist',

                    companyName:
                        'Different Company',

                    departmentName:
                        'Procurement',

                    emailAddress:
                        `completely.different.${runId}@example.com`,

                    phoneNumber:
                        '0507777799',

                    roleInReportedMatter:
                        'Victim'
                })
            )
    }
};


/**
 * ============================================================
 * AI-SIM-025
 * ALL PERSON FIELDS DIFFERENT
 * NO SHARED TOKEN IN PERSON NAME
 *
 * Purpose:
 * Isolate whether the shared runId inside the person name
 * contributed to AI-SIM-024 returning "Name Match".
 *
 * IMPORTANT:
 * runId intentionally NOT included in fullName.
 * ============================================================
 */
export const NoSharedPersonTokensReport: ReportData = {
    ...SimilarityBaseReport,

    individualsInvolved: {
        canIdentify: 'Yes',

        individuals:
            SimilarityBaseReport.individualsInvolved.individuals?.map(
                person => ({
                    ...person,

                    fullName:
                        'Omar Khaled Hassan',

                    jobTitle:
                        'Procurement Specialist',

                    companyName:
                        'Different Company',

                    departmentName:
                        'Procurement',

                    emailAddress:
                        `omar.khaled.${runId}@different-example.com`,

                    phoneNumber:
                        '0558764321',

                    roleInReportedMatter:
                        'Victim'
                })
            )
    }
};


/**
 * ============================================================
 * UNRELATED CONTROL
 * ============================================================
 */
export const UnrelatedReport: ReportData = {
    ...SimilarityBaseReport,

    reportDetails: {
        ...SimilarityBaseReport.reportDetails,
        category: 'Conflict of Interest – HR',
        incidentDescription:
            `An employee may have participated in a business decision ` +
            `involving a related party. Test ${runId}.`,
        policyReference: 'Conflict of Interest Policy',
        awarenessMethod: 'I became aware through internal business communication.',
        location: 'Corporate Office'
    },

    individualsInvolved: {
        canIdentify: 'Yes',

        individuals: [
            {
                fullName:
                    `Different Person ${runId}`,

                jobTitle:
                    'Procurement Specialist',

                companyName:
                    'Different Company',

                departmentName:
                    'Procurement',

                emailAddress:
                    `unrelated.${runId}@example.com`,

                phoneNumber:
                    '0507777777',

                roleInReportedMatter:
                    'Victim'
            }
        ]
    }
};

/**
 * AI-SIM-026
 * Exact name match, all other person fields different.
 */
export const ExactNameOnlyReport: ReportData = {
    ...SimilarityBaseReport,

    individualsInvolved: {
        canIdentify: 'Yes',

        individuals:
            SimilarityBaseReport.individualsInvolved.individuals?.map(
                person => ({
                    ...person,

                    // Same name as the base report
                    fullName: person.fullName,

                    jobTitle: 'Procurement Specialist',
                    companyName: 'Different Company',
                    departmentName: 'Procurement',

                    emailAddress:
                        `name.only.${runId}@different-example.com`,

                    phoneNumber: '0558764321',

                    roleInReportedMatter:
                        'Victim'
                })
            )
    }
};

/**
 * ============================================================
 * AI-SIM-027
 * EXACT EMAIL ONLY
 * ============================================================
 */
export const ExactEmailOnlyReport: ReportData = {
    ...SimilarityBaseReport,

    individualsInvolved: {
        canIdentify: 'Yes',

        individuals: SimilarityBaseReport.individualsInvolved.individuals?.map(
            person => ({
                ...person,

                fullName: 'Omar Khaled Hassan',
                jobTitle: 'Procurement Specialist',
                companyName: 'Different Company',
                departmentName: 'Procurement',

                // ONLY matching field
                emailAddress: person.emailAddress,

                phoneNumber: '0558764321',

                roleInReportedMatter:
                    'Victim'
            })
        )
    }
};


/**
 * ============================================================
 * AI-SIM-028
 * EXACT PHONE ONLY
 * ============================================================
 */
export const ExactPhoneOnlyReport: ReportData = {
    ...SimilarityBaseReport,

    individualsInvolved: {
        canIdentify: 'Yes',

        individuals: SimilarityBaseReport.individualsInvolved.individuals?.map(
            person => ({
                ...person,

                fullName: 'Youssef Mahmoud Ali',
                jobTitle: 'Procurement Specialist',
                companyName: 'Different Company',
                departmentName: 'Procurement',

                emailAddress:
                    `phone.only.${runId}@different-example.com`,

                // ONLY matching field
                phoneNumber: person.phoneNumber,

                roleInReportedMatter:
                    'Victim'
            })
        )
    }
};


/**
 * ============================================================
 * AI-SIM-029
 * EXACT POSITION ONLY
 * ============================================================
 */
export const ExactPositionOnlyReport: ReportData = {
    ...SimilarityBaseReport,

    individualsInvolved: {
        canIdentify: 'Yes',

        individuals: SimilarityBaseReport.individualsInvolved.individuals?.map(
            person => ({
                ...person,

                fullName: 'Khaled Mahmoud Ibrahim',

                // ONLY matching field
                jobTitle: person.jobTitle,

                companyName: 'Different Company',
                departmentName: 'Procurement',

                emailAddress:
                    `position.only.${runId}@different-example.com`,

                phoneNumber: '0558764322',

                roleInReportedMatter:
                    'Victim'
            })
        )
    }
};


/**
 * ============================================================
 * AI-SIM-030
 * EXACT COMPANY ONLY
 * ============================================================
 */
export const ExactCompanyOnlyReport: ReportData = {
    ...SimilarityBaseReport,

    individualsInvolved: {
        canIdentify: 'Yes',

        individuals: SimilarityBaseReport.individualsInvolved.individuals?.map(
            person => ({
                ...person,

                fullName: 'Mostafa Hassan Ibrahim',
                jobTitle: 'Procurement Specialist',

                // ONLY matching field
                companyName: person.companyName,

                departmentName: 'Procurement',

                emailAddress:
                    `company.only.${runId}@different-example.com`,

                phoneNumber: '0558764323',

                roleInReportedMatter:
                    'Victim'
            })
        )
    }
};


/**
 * ============================================================
 * AI-SIM-031
 * EXACT DEPARTMENT ONLY
 * ============================================================
 */
export const ExactDepartmentOnlyReport: ReportData = {
    ...SimilarityBaseReport,

    individualsInvolved: {
        canIdentify: 'Yes',

        individuals: SimilarityBaseReport.individualsInvolved.individuals?.map(
            person => ({
                ...person,

                fullName: 'Tarek Mahmoud Hassan',
                jobTitle: 'Procurement Specialist',
                companyName: 'Different Company',

                // ONLY matching field
                departmentName: person.departmentName,

                emailAddress:
                    `department.only.${runId}@different-example.com`,

                phoneNumber: '0558764324',

                roleInReportedMatter:
                    'Victim'
            })
        )
    }
};


/**
 * ============================================================
 * AI-SIM-032
 * EXACT ROLE ONLY
 * ============================================================
 */
export const ExactRoleOnlyReport: ReportData = {
    ...SimilarityBaseReport,

    individualsInvolved: {
        canIdentify: 'Yes',

        individuals: SimilarityBaseReport.individualsInvolved.individuals?.map(
            person => ({
                ...person,

                fullName: 'Mahmoud Ibrahim Hassan',
                jobTitle: 'Procurement Specialist',
                companyName: 'Different Company',
                departmentName: 'Procurement',

                emailAddress:
                    `role.only.${runId}@different-example.com`,

                phoneNumber: '0558764325',

                // ONLY matching field
                roleInReportedMatter: person.roleInReportedMatter
            })
        )
    }
};
/**
 * ============================================================
 * BENCHMARK COLLECTION
 * ============================================================
 */
export const SimilarityBenchmarkData = {
    runId,

    base:
        SimilarityBaseReport,

    scenarios: {
        exactDuplicate:
            ExactDuplicateReport,

        semanticParaphrase:
            SemanticParaphraseReport,

        differentPerson:
            DifferentPersonReport,

        noPerson:
            NoPersonReport,

        differentClassification:
            DifferentClassificationReport,

        differentSubcategory:
            DifferentSubcategoryReport,

        differentTitle:
            DifferentTitleReport,

        differentDescription:
            DifferentDescriptionReport,

        differentPersonName:
            DifferentPersonNameReport,

        differentPersonEmail:
            DifferentPersonEmailReport,

        differentPersonPhone:
            DifferentPersonPhoneReport,

        differentPersonPosition:
            DifferentPersonPositionReport,

        differentPersonCompany:
            DifferentPersonCompanyReport,

        differentPersonDepartment:
            DifferentPersonDepartmentReport,

        differentPersonRole:
            DifferentPersonRoleReport,

        differentPersonContact:
            DifferentPersonContactReport,

        differentPersonIdentity:
            DifferentPersonIdentityReport,

        differentPersonNamePosition:
            DifferentPersonNamePositionReport,

        differentPersonNameDepartment:
            DifferentPersonNameDepartmentReport,

        differentPersonPositionDepartment:
            DifferentPersonPositionDepartmentReport,

        differentPersonEmployment:
            DifferentPersonEmploymentReport,

        differentPersonNamePositionDepartment:
            DifferentPersonNamePositionDepartmentReport,

        differentPersonProfile:
            DifferentPersonProfileReport,

        completelyDifferentPerson:
            CompletelyDifferentPersonReport,

        noSharedPersonTokens:
            NoSharedPersonTokensReport,
        exactNameOnly: ExactNameOnlyReport,
        unrelated:
            UnrelatedReport
    }
} as const;
