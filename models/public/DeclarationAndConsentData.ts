/** The single acknowledgement exposed by Declaration and Consent. */
export interface DeclarationAndConsentData {
  acknowledged: boolean;
}

export function isDeclarationAccepted(data: DeclarationAndConsentData): boolean {
  return data.acknowledged === true;
}
