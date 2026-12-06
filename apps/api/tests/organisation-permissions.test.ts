
import { describe, expect, it } from "vitest";

import { MembershipRole } from "../src/generated/prisma/enums.js";
import {
  hasOrganisationPermission,
  ORGANISATION_PERMISSIONS,
} from "../src/lib/organisation-permissions.js";

describe("Organisation permission policy", () => {
  it("allows owners all defined permissions", () => {
    for (const permission of Object.keys(
      ORGANISATION_PERMISSIONS,
    ) as Array<keyof typeof ORGANISATION_PERMISSIONS>) {
      expect(
        hasOrganisationPermission(MembershipRole.OWNER, permission),
      ).toBe(true);
    }
  });

  it("allows admins all permissions except ownership operations", () => {
    expect(
      hasOrganisationPermission(MembershipRole.ADMIN, "MANAGE_MEMBERS"),
    ).toBe(true);

    expect(
      hasOrganisationPermission(MembershipRole.ADMIN, "MANAGE_FORMS"),
    ).toBe(true);

    expect(
      hasOrganisationPermission(MembershipRole.ADMIN, "PUBLISH_FORMS"),
    ).toBe(true);

    expect(
      hasOrganisationPermission(MembershipRole.ADMIN, "EXPORT_SUBMISSIONS"),
    ).toBe(true);

    expect(
      hasOrganisationPermission(MembershipRole.ADMIN, "DELETE_ORGANISATION"),
    ).toBe(false);

    expect(
      hasOrganisationPermission(MembershipRole.ADMIN, "TRANSFER_OWNERSHIP"),
    ).toBe(false);
  });

  it("restricts enumerators to field submission and organisation viewing", () => {
    expect(
      hasOrganisationPermission(MembershipRole.ENUMERATOR, "VIEW_ORGANISATION"),
    ).toBe(true);

    expect(
      hasOrganisationPermission(MembershipRole.ENUMERATOR, "SUBMIT_RECORDS"),
    ).toBe(true);

    expect(
      hasOrganisationPermission(MembershipRole.ENUMERATOR, "MANAGE_FORMS"),
    ).toBe(false);

    expect(
      hasOrganisationPermission(MembershipRole.ENUMERATOR, "VIEW_SUBMISSIONS"),
    ).toBe(false);
  });

  it("restricts viewers to organisation and submission viewing", () => {
    expect(
      hasOrganisationPermission(MembershipRole.VIEWER, "VIEW_ORGANISATION"),
    ).toBe(true);

    expect(
      hasOrganisationPermission(MembershipRole.VIEWER, "VIEW_SUBMISSIONS"),
    ).toBe(true);

    expect(
      hasOrganisationPermission(MembershipRole.VIEWER, "SUBMIT_RECORDS"),
    ).toBe(false);

    expect(
      hasOrganisationPermission(MembershipRole.VIEWER, "MANAGE_FORMS"),
    ).toBe(false);
  });
});
