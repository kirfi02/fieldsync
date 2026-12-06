
import { afterAll, describe, expect, it } from "vitest";
import request from "supertest";
import { randomUUID } from "node:crypto";

import { app } from "../src/app.js";
import {
  generateSessionToken,
  hashSessionToken,
  hashPassword,
} from "../src/lib/security.js";
import { cleanupTestAccount } from "./helpers/test-database.js";

const testEmail = `organisations-${randomUUID()}@example.com`;
const testPassword = "FieldSync-Organisation-Test-2026!";

let organisationId: string | undefined;
let suspendedOrganisationId: string | undefined;
let unrelatedOrganisationId: string | undefined;

afterAll(async () => {
  await cleanupTestAccount(testEmail);

  const { prisma } = await import("../src/lib/prisma.js");

  const organisationIds = [
    organisationId,
    suspendedOrganisationId,
    unrelatedOrganisationId,
  ].filter((id): id is string => Boolean(id));

  if (organisationIds.length > 0) {
    await prisma.organisation.deleteMany({
      where: {
        id: { in: organisationIds },
      },
    });
  }
});

describe("Organisation API", () => {
  it("rejects unauthenticated organisation listing requests", async () => {
    const response = await request(app)
      .get("/api/organisations")
      .expect(401);

    expect(response.body).toEqual({
      error: "Authentication required",
    });
  });

  it("returns only the authenticated user's active organisations", async () => {
    const { prisma } = await import("../src/lib/prisma.js");

    const passwordHash = await hashPassword(testPassword);

    const user = await prisma.user.create({
      data: {
        name: "Organisation Test User",
        email: testEmail,
        passwordHash,
      },
    });

    const activeOrganisation = await prisma.organisation.create({
      data: {
        name: "Active Test Organisation",
        slug: `active-test-${randomUUID()}`,
      },
    });

    organisationId = activeOrganisation.id;

    const suspendedOrganisation = await prisma.organisation.create({
      data: {
        name: "Suspended Test Organisation",
        slug: `suspended-test-${randomUUID()}`,
      },
    });

    suspendedOrganisationId = suspendedOrganisation.id;

    const unrelatedOrganisation = await prisma.organisation.create({
      data: {
        name: "Unrelated Test Organisation",
        slug: `unrelated-test-${randomUUID()}`,
      },
    });

    unrelatedOrganisationId = unrelatedOrganisation.id;

    await prisma.membership.createMany({
      data: [
        {
          userId: user.id,
          organisationId: activeOrganisation.id,
          role: "ADMIN",
          status: "ACTIVE",
        },
        {
          userId: user.id,
          organisationId: suspendedOrganisation.id,
          role: "ENUMERATOR",
          status: "SUSPENDED",
        },
      ],
    });

    const sessionToken = generateSessionToken();

    await prisma.session.create({
      data: {
        userId: user.id,
        tokenHash: hashSessionToken(sessionToken),
        expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      },
    });

    const response = await request(app)
      .get("/api/organisations")
      .set("Cookie", `fieldsync_session=${sessionToken}`)
      .expect(200);

    expect(response.body.organisations).toHaveLength(1);

    expect(response.body.organisations[0]).toMatchObject({
      id: activeOrganisation.id,
      name: activeOrganisation.name,
      slug: activeOrganisation.slug,
      role: "ADMIN",
      membershipStatus: "ACTIVE",
    });

    const returnedIds = response.body.organisations.map(
      (organisation: { id: string }) => organisation.id,
    );

    expect(returnedIds).toContain(activeOrganisation.id);
    expect(returnedIds).not.toContain(suspendedOrganisation.id);
    expect(returnedIds).not.toContain(unrelatedOrganisation.id);
  });
});
