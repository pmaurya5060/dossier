import type { UserIdentity } from "convex/server";

export const getActiveOrganizationId = (
  identity: UserIdentity,
): string | null => {
  const organizationClaim = identity.o;
  if (
    organizationClaim &&
    typeof organizationClaim === "object" &&
    !Array.isArray(organizationClaim)
  ) {
    const organizationId = organizationClaim.id;
    const organizationRole = organizationClaim.rol;
    if (
      typeof organizationId === "string" &&
      organizationId.length > 0 &&
      typeof organizationRole === "string" &&
      organizationRole.length > 0
    ) {
      return organizationId;
    }
  }

  const legacyOrganizationId = identity.org_id;
  const legacyOrganizationRole = identity.org_role;
  return typeof legacyOrganizationId === "string" &&
    legacyOrganizationId.length > 0 &&
    typeof legacyOrganizationRole === "string" &&
    legacyOrganizationRole.length > 0
    ? legacyOrganizationId
    : null;
};
