import { logUnexpectedFailure } from "./error-logging";

export type DocumentTitleValidation =
  | { valid: true; title: string }
  | { valid: false; error: string };

export const MAX_DOCUMENT_TITLE_LENGTH = 120;

export const validateDocumentTitle = (
  value: string,
): DocumentTitleValidation => {
  const title = value.trim();

  if (!title) {
    return { valid: false, error: "A document title is required." };
  }

  if (title.length > MAX_DOCUMENT_TITLE_LENGTH) {
    return {
      valid: false,
      error: `Document titles must be ${MAX_DOCUMENT_TITLE_LENGTH} characters or fewer.`,
    };
  }

  if (/[\u0000-\u001f\u007f]/.test(title)) {
    return {
      valid: false,
      error: "Document titles cannot contain control characters.",
    };
  }

  return { valid: true, title };
};

export const saveDocumentTitle = async (
  value: string,
  save: (title: string) => Promise<unknown>,
): Promise<DocumentTitleValidation> => {
  const validation = validateDocumentTitle(value);
  if (!validation.valid) {
    return validation;
  }

  try {
    await save(validation.title);
    return validation;
  } catch (error) {
    logUnexpectedFailure("documents.rename", error);
    return {
      valid: false,
      error: "Unable to rename the document. Your title is still available to retry.",
    };
  }
};
