import type { Doc } from "@/convex/_generated/dataModel";

export type TeamShareRole = "editor" | "viewer";
export type DocumentAccessRole = "owner" | TeamShareRole;
export type AccessibleDocument = Doc<"documents"> & {
  accessRole: DocumentAccessRole;
};

export const getDocumentAccessRole = (
  document: Pick<Doc<"documents">, "ownerId" | "organizationId" | "teamRole">,
  subject: string,
  activeOrganizationId: string | null,
): DocumentAccessRole | null => {
  if (document.ownerId === subject) {
    return "owner";
  }

  if (
    activeOrganizationId &&
    document.organizationId === activeOrganizationId &&
    (document.teamRole === "editor" || document.teamRole === "viewer")
  ) {
    return document.teamRole;
  }

  return null;
};

export const canEditDocument = (
  role: DocumentAccessRole | null,
): boolean => role === "owner" || role === "editor";
