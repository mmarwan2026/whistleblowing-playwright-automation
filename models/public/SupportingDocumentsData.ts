export type SupportingDocumentsAnswer = 'Yes' | 'No';

/** Supporting document selection and uploaded-file metadata. */
export interface SupportingDocumentsData {
  hasSupportingDocuments: SupportingDocumentsAnswer;
  filePaths?: string[];
  fileDescriptions?: string[];
}
