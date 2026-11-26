export type CanIdentifyEntity = 'Yes' | 'No';

export interface EntityInvolved {
  entityName: string;
  relationshipToReportedMatter: 'Subject of the Report' | 'Employer of an Involved Individual' | 'Contractor' | 'Supplier' | 'Business Partner' | 'Witness' | 'Affected Party';
}

export interface EntitiesInvolvedData {
  canIdentify: CanIdentifyEntity;

  entities?: EntityInvolved[];
}
