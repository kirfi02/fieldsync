
import { afterAll, describe, expect, it } from "vitest";
import request from "supertest";
import { randomUUID } from "node:crypto";

import { app } from "../src/app.js";
import { hashSessionToken } from "../src/lib/security.js";
import { cleanupTestAccount } from "./helpers/test-database.js";

const TEST_ORIGIN = "http://localhost:5173";

const testEmail = `registration-${randomUUID()}@example.com`;
const testPassword = "FieldSync-Test-Password-2026!";
const testName = "FieldSync Integration Tester";
const testOrganisation = "FieldSync Test Organisation";

afterAll(async () => {
  await cleanupTestAccount(testEmail);
});

describe("Authentication API", () => {
  describe("POST /api/auth/register", () => {
    it("rejects invalid registration details", async () => {
      const response = await request(app)
        .post("/api/auth/register")
        .set("Origin", TEST_ORIGIN)
        .send({
          name: "Test User",
          email: "invalid-email",
          password: "short",
          organisationName: "Test Organisation",
        })
        .expect(400);

      expect(response.body.error).toBe(
        "Invalid registration details",
      );
    });

    it("creates a user, organisation, owner membership and session", async () => {
      const response = await request(app)
        .post("/api/auth/register")
        .set("Origin", TEST_ORIGIN)
        .send({
          name: testName,
          email: testEmail,
          password: testPassword,
          organisationName: testOrganisation,
        })
        .expect(201);

      expect(response.body).toMatchObject({
        message: "Registration successful",
        user: {
          name: testName,
          email: testEmail,
        },
        organisation: {
          name: testOrganisation,
        },
      });

      expect(response.body.user.id).toBeDefined();

      const organisationId = response.body.organisation.id;
      expect(organisationId).toBeDefined();

      expect(response.body.organisation.slug).toMatch(
        /^fieldsync-test-organisation-[a-f0-9]{8}$/,
      );

      const cookies = response.headers["set-cookie"];

      expect(cookies).toBeDefined();
      expect(cookies).toHaveLength(1);
      expect(cookies[0]).toContain("fieldsync_session=");
      expect(cookies[0]).toContain("HttpOnly");
      expect(cookies[0]).toContain("SameSite=Lax");

      const sessionToken = cookies[0]
        .split(";")[0]
        .split("=")[1];

      const { prisma } = await import("../src/lib/prisma.js");

      const user = await prisma.user.findUnique({
        where: {
          email: testEmail,
        },
        include: {
          memberships: true,
          sessions: true,
        },
      });

      expect(user).not.toBeNull();
      expect(user!.name).toBe(testName);
      expect(user!.passwordHash).not.toBe(testPassword);
      expect(user!.passwordHash).toMatch(/^\$argon2id\$/);

      expect(user!.memberships).toHaveLength(1);
      expect(user!.memberships[0]).toMatchObject({
        organisationId,
        role: "OWNER",
        status: "ACTIVE",
      });

      expect(user!.sessions).toHaveLength(1);
      expect(user!.sessions[0].revokedAt).toBeNull();

      // Verify the stored hash corresponds to the browser session token.
      expect(user!.sessions[0].tokenHash).toBe(
        hashSessionToken(sessionToken),
      );

      const organisation = await prisma.organisation.findUnique({
        where: {
          id: organisationId,
        },
      });

      expect(organisation).not.toBeNull();
      expect(organisation!.name).toBe(testOrganisation);
    });
  });

  describe("POST /api/auth/login", () => {
    it("rejects invalid login details", async () => {
      const response = await request(app)
        .post("/api/auth/login")
        .set("Origin", TEST_ORIGIN)
        .send({
          email: "invalid-email",
          password: "",
        })
        .expect(400);

      expect(response.body.error).toBe(
        "Invalid login details",
      );
    });
  });

  describe("GET /api/auth/me", () => {
    it("rejects requests without an authenticated session", async () => {
      const response = await request(app)
        .get("/api/auth/me")
        .expect(401);

      expect(response.body).toEqual({
        error: "Authentication required",
      });
    });
  });
});
