export type ReporterIdentityType = 'anonymous' | 'identified';

/** Reporter data captured on Reporter Information. */
export interface ReporterInfoData {

  identityType: ReporterIdentityType;

  // Anonymous Reporter

  relationshipToRsg?: string;

  // Identified Reporter

  firstName?: string;

  lastName?: string;

  company?: string;

  department?: string;

  position?: string;

  phoneNumber?: string;

  countryCode?: string;

  emailAddress?: string;
}
