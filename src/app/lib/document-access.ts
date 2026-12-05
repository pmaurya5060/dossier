import type { Doc } from "@/convex/_generated/dataModel";

export type TeamShareRole = "editor" | "viewer";
export type DocumentAccessRole = "owner" | TeamShareRole;
export type DocumentLifecycleStatus = "active" | "archived" | "trashed";
export type AccessibleDocument = Doc<"documents"> & {
  accessRole: DocumentAccessRole;
};

export const getDocumentAccessRole = (
  document: Pick<
    Doc<"documents">,
    "ownerId" | "organizationId" | "teamRole" | "lifecycleStatus"
  >,
  subject: string,
  activeOrganizationId: string | null,
): DocumentAccessRole | null => {
  if (document.ownerId === subject) {
    return "owner";
  }

  if (
    (document.lifecycleStatus === undefined ||
      document.lifecycleStatus === "active") &&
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
