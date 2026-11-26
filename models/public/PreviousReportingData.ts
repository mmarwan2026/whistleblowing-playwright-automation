/** Fields exposed by the live Previous Reporting step. */
export interface PreviousReportingData {
  previouslyReported: 'Yes' | 'No';
  reportingChannel?: 'platform' | 'anotherChannel';
  reportingChannelType?: 'Email' | 'Message' | 'Telephone' | 'In Person' | 'Another Reporting System' | 'Other';
  reportedToDepartment?: string;
  hasSystemReference?: 'Yes' | 'No';
  referenceNumber?: string;
  reportingDate?: string;
  outcomeIfKnown?: string;
  fullName?: string;
  jobTitle?: string;
  companyName?: string;
  departmentName?: string;
  countryCode?: string;
  phoneNumber?: string;
  emailAddress?: string;
}
