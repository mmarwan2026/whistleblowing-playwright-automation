export type RoleInReportedMatter =
  | 'Victim'
  | 'Reporter'
  | 'Alleged Perpetrator'
  | 'Witness';

export type CanIdentifyIndividual = 'Yes' | 'No';


export interface InvolvedIndividual {
  fullName: string;
  jobTitle: string;
  companyName: string;

  departmentName?: string;
  emailAddress?: string;
  countryCode?: string;
  phoneNumber?: string;

  roleInReportedMatter?: RoleInReportedMatter;
}


export interface IndividualsInvolvedData {
  canIdentify: CanIdentifyIndividual;
  involvesInternalAuditTeam?: boolean;

  individuals?: InvolvedIndividual[];
}
