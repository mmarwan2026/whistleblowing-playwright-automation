# E2E report data names

Fixtures use the current public UI naming. Their values describe synthetic QA reports.

| Previous name | Current name |
| --- | --- |
| `reporterCategory` | `relationshipToRsg` |
| `mobile` / `mobileCountryCode` | `phoneNumber` / `countryCode` |
| Reporter `email` | `emailAddress` |
| `personsInvolved.persons` | `individualsInvolved.individuals` |
| Individual `position` | `jobTitle` |
| Individual `company` / `department` | `companyName` / `departmentName` |
| Individual `email` / `phone` | `emailAddress` / `phoneNumber` |
| `roleInIncident` | `roleInReportedMatter` |
| Entity `relationship` | `relationshipToReportedMatter` |
| `evidence.hasSupportingEvidence` | `supportingDocuments.hasSupportingDocuments` |
| `declaration` | `declarationAndConsent` |

Reporter `company`, `department` and `position` retain their names because those
are the live Reporter Information labels. Individual fields use the distinct
Company Name, Department Name and Job Title labels.

These names are shared by the models, page objects, flows and tests. The source
Word review's Required Change wording remains separate from automation names.

Individuals also support optional `countryCode` and the group-level
`involvesInternalAuditTeam` checkbox. The full anonymous fixture uses `+966` in
the individuals' native selector, where that option is available. The reporter's
separate searchable picker has a recorded `+966` search defect.

The full anonymous report describes a commercial conflict of interest. Similarity
fixtures use current category options: `Other` for their safety narrative,
`Conflict of Interest – HR` and `Fraud` for category variations. These are current
UI selections, not claims that the old and new classification taxonomies are equivalent.
