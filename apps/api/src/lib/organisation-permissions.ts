
import { MembershipRole } from "../generated/prisma/enums.js";

/**
 * Central permission definitions for FieldSync organisation roles.
 */
export const ORGANISATION_PERMISSIONS = {
  VIEW_ORGANISATION: [
    MembershipRole.OWNER,
    MembershipRole.ADMIN,
    MembershipRole.ENUMERATOR,
    MembershipRole.VIEWER,
  ],

  MANAGE_MEMBERS: [
    MembershipRole.OWNER,
    MembershipRole.ADMIN,
  ],

  MANAGE_FORMS: [
    MembershipRole.OWNER,
    MembershipRole.ADMIN,
  ],

  PUBLISH_FORMS: [
    MembershipRole.OWNER,
    MembershipRole.ADMIN,
  ],

  SUBMIT_RECORDS: [
    MembershipRole.OWNER,
    MembershipRole.ADMIN,
    MembershipRole.ENUMERATOR,
  ],

  VIEW_SUBMISSIONS: [
    MembershipRole.OWNER,
    MembershipRole.ADMIN,
    MembershipRole.VIEWER,
  ],

  EXPORT_SUBMISSIONS: [
    MembershipRole.OWNER,
    MembershipRole.ADMIN,
  ],

  DELETE_ORGANISATION: [
    MembershipRole.OWNER,
  ],

  TRANSFER_OWNERSHIP: [
    MembershipRole.OWNER,
  ],
} as const satisfies Record<
  string,
  readonly MembershipRole[]
>;

/**
 * Permission names supported by FieldSync.
 */
export type OrganisationPermission =
  keyof typeof ORGANISATION_PERMISSIONS;

/**
 * Return whether a membership role has a specific permission.
 */
export function hasOrganisationPermission(
  role: MembershipRole,
  permission: OrganisationPermission,
): boolean {
  return ORGANISATION_PERMISSIONS[permission].some(
    (allowedRole) => allowedRole === role,
  );
}
