
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import { randomUUID } from "node:crypto";

import { app } from "../src/app.js";
import {
  generateSessionToken,
  hashSessionToken,
  hashPassword,
} from "../src/lib/security.js";

const testPassword = "FieldSync-Members-Test-2026!";

const testAccounts = {
  owner: `members-owner-${randomUUID()}@example.com`,
  admin: `members-admin-${randomUUID()}@example.com`,
  enumerator: `members-enumerator-${randomUUID()}@example.com`,
  viewer: `members-viewer-${randomUUID()}@example.com`,
  outsider: `members-outsider-${randomUUID()}@example.com`,
};

const sessionTokens: Record<string, string> = {};

let organisationId: string;
let unrelatedOrganisationId: string;

beforeAll(async () => {
  const { prisma } = await import("../src/lib/prisma.js");

  const passwordHash = await hashPassword(testPassword);

  const users = await Promise.all(
    Object.entries(testAccounts).map(async ([role, email]) => {
      const user = await prisma.user.create({
        data: {
          name: `Member ${role}`,
          email,
          passwordHash,
        },
      });

      const token = generateSessionToken();

      await prisma.session.create({
        data: {
          userId: user.id,
          tokenHash: hashSessionToken(token),
          expiresAt: new Date(Date.now() + 60 * 60 * 1000),
        },
      });

      sessionTokens[role] = token;

      return { role, user };
    }),
  );

  const organisation = await prisma.organisation.create({
    data: {
      name: "Member Management Test Organisation",
      slug: `member-management-${randomUUID()}`,
    },
  });

  organisationId = organisation.id;

  const unrelatedOrganisation = await prisma.organisation.create({
    data: {
      name: "Unrelated Member Test Organisation",
      slug: `unrelated-members-${randomUUID()}`,
    },
  });

  unrelatedOrganisationId = unrelatedOrganisation.id;

  const userByRole = Object.fromEntries(
    users.map(({ role, user }) => [role, user]),
  );

  await prisma.membership.createMany({
    data: [
      {
        userId: userByRole.owner.id,
        organisationId,
        role: "OWNER",
        status: "ACTIVE",
      },
      {
        userId: userByRole.admin.id,
        organisationId,
        role: "ADMIN",
        status: "ACTIVE",
      },
      {
        userId: userByRole.enumerator.id,
        organisationId,
        role: "ENUMERATOR",
        status: "ACTIVE",
      },
      {
        userId: userByRole.viewer.id,
        organisationId,
        role: "VIEWER",
        status: "ACTIVE",
      },
      {
        userId: userByRole.outsider.id,
        organisationId: unrelatedOrganisationId,
        role: "OWNER",
        status: "ACTIVE",
      },
    ],
  });
});

afterAll(async () => {
  const { prisma } = await import("../src/lib/prisma.js");

  const emails = Object.values(testAccounts);

  const users = await prisma.user.findMany({
    where: {
      email: {
        in: emails,
      },
    },
    select: {
      id: true,
    },
  });

  await prisma.user.deleteMany({
    where: {
      id: {
        in: users.map((user) => user.id),
      },
    },
  });

  await prisma.organisation.deleteMany({
    where: {
      id: {
        in: [organisationId, unrelatedOrganisationId],
      },
    },
  });
});

describe("Organisation member management API", () => {
  const membersEndpoint = () =>
    `/api/organisations/${organisationId}/members`;

  it("rejects unauthenticated member listing requests", async () => {
    const response = await request(app)
      .get(membersEndpoint())
      .expect(401);

    expect(response.body).toEqual({
      error: "Authentication required",
    });
  });

  it("allows owners to list organisation members", async () => {
    const response = await request(app)
      .get(membersEndpoint())
      .set("Cookie", `fieldsync_session=${sessionTokens.owner}`)
      .expect(200);

    expect(response.body.members).toHaveLength(4);

    expect(response.body.members).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          email: testAccounts.owner,
          role: "OWNER",
          status: "ACTIVE",
        }),
        expect.objectContaining({
          email: testAccounts.admin,
          role: "ADMIN",
          status: "ACTIVE",
        }),
        expect.objectContaining({
          email: testAccounts.enumerator,
          role: "ENUMERATOR",
          status: "ACTIVE",
        }),
        expect.objectContaining({
          email: testAccounts.viewer,
          role: "VIEWER",
          status: "ACTIVE",
        }),
      ]),
    );

    expect(
      response.body.members.some(
        (member: { email: string }) =>
          member.email === testAccounts.outsider,
      ),
    ).toBe(false);
  });

  it("allows admins to list organisation members", async () => {
    const response = await request(app)
      .get(membersEndpoint())
      .set("Cookie", `fieldsync_session=${sessionTokens.admin}`)
      .expect(200);

    expect(response.body.members).toHaveLength(4);
  });

  it("prevents enumerators from listing organisation members", async () => {
    const response = await request(app)
      .get(membersEndpoint())
      .set("Cookie", `fieldsync_session=${sessionTokens.enumerator}`)
      .expect(403);

    expect(response.body).toEqual({
      error: "You do not have permission to perform this action",
    });
  });

  it("prevents viewers from listing organisation members", async () => {
    const response = await request(app)
      .get(membersEndpoint())
      .set("Cookie", `fieldsync_session=${sessionTokens.viewer}`)
      .expect(403);

    expect(response.body).toEqual({
      error: "You do not have permission to perform this action",
    });
  });

  it("prevents members of another organisation from listing its members", async () => {
    const response = await request(app)
      .get(membersEndpoint())
      .set("Cookie", `fieldsync_session=${sessionTokens.outsider}`)
      .expect(403);

    expect(response.body).toEqual({
      error: "You do not have access to this organisation",
    });
  });
});
