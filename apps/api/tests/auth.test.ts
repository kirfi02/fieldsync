
import { afterAll, describe, expect, it } from "vitest";
import request from "supertest";
import { randomUUID } from "node:crypto";

import { app } from "../src/app.js";
import {
  generateSessionToken,
  hashSessionToken,
} from "../src/lib/security.js";
import { cleanupTestAccount } from "./helpers/test-database.js";

const TEST_ORIGIN = "http://localhost:5173";

const testEmail = `registration-${randomUUID()}@example.com`;
const testPassword = "FieldSync-Test-Password-2026!";
const testName = "FieldSync Integration Tester";
const testOrganisation = "FieldSync Test Organisation";

let sessionCookie: string | undefined;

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

    it("rejects registration with an email that already exists", async () => {
      const response = await request(app)
        .post("/api/auth/register")
        .set("Origin", TEST_ORIGIN)
        .send({
          name: testName,
          email: testEmail,
          password: testPassword,
          organisationName: "Duplicate Test Organisation",
        })
        .expect(409);

      expect(response.body.error).toBeDefined();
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

    it("rejects an incorrect password", async () => {
      const response = await request(app)
        .post("/api/auth/login")
        .set("Origin", TEST_ORIGIN)
        .send({
          email: testEmail,
          password: "Incorrect-Password-2026!",
        })
        .expect(401);

      expect(response.body.error).toBe(
        "Invalid email or password",
      );
    });

    it("authenticates a registered user and issues a session cookie", async () => {
      const response = await request(app)
        .post("/api/auth/login")
        .set("Origin", TEST_ORIGIN)
        .send({
          email: testEmail,
          password: testPassword,
        })
        .expect(200);

      expect(response.body).toMatchObject({
        message: "Login successful",
        user: {
          email: testEmail,
          name: testName,
        },
      });

      const cookies = response.headers["set-cookie"];

      expect(cookies).toBeDefined();
      expect(cookies).toHaveLength(1);
      expect(cookies[0]).toContain("fieldsync_session=");
      expect(cookies[0]).toContain("HttpOnly");
      expect(cookies[0]).toContain("SameSite=Lax");

      sessionCookie = cookies[0].split(";")[0];

      const { prisma } = await import("../src/lib/prisma.js");

      const user = await prisma.user.findUnique({
        where: {
          email: testEmail,
        },
        include: {
          sessions: true,
        },
      });

      expect(user).not.toBeNull();
      expect(user!.sessions).toHaveLength(2);

      const loginToken = sessionCookie.split("=")[1];

      const loginSession = user!.sessions.find(
        (session) =>
          session.tokenHash === hashSessionToken(loginToken),
      );

      expect(loginSession).toBeDefined();
      expect(loginSession!.revokedAt).toBeNull();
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

    it("returns the authenticated user and organisation memberships", async () => {
      expect(sessionCookie).toBeDefined();

      const response = await request(app)
        .get("/api/auth/me")
        .set("Cookie", sessionCookie!)
        .expect(200);

      expect(response.body.user).toMatchObject({
        email: testEmail,
        name: testName,
      });

      expect(response.body.user.memberships).toHaveLength(1);

      expect(response.body.user.memberships[0]).toMatchObject({
        role: "OWNER",
        organisation: {
          name: testOrganisation,
        },
      });
    });

    it("rejects an expired session", async () => {
      const { prisma } = await import("../src/lib/prisma.js");

      const user = await prisma.user.findUnique({
        where: {
          email: testEmail,
        },
        select: {
          id: true,
        },
      });

      expect(user).not.toBeNull();

      const expiredToken = generateSessionToken();

      await prisma.session.create({
        data: {
          userId: user!.id,
          tokenHash: hashSessionToken(expiredToken),
          expiresAt: new Date(Date.now() - 60_000),
        },
      });

      const response = await request(app)
        .get("/api/auth/me")
        .set("Cookie", `fieldsync_session=${expiredToken}`)
        .expect(401);

      expect(response.body).toEqual({
        error: "Invalid or expired session",
      });
    });

    it("rejects an authenticated session when the account is disabled", async () => {
      expect(sessionCookie).toBeDefined();

      const { prisma } = await import("../src/lib/prisma.js");

      const user = await prisma.user.findUnique({
        where: {
          email: testEmail,
        },
        select: {
          id: true,
          disabledAt: true,
        },
      });

      expect(user).not.toBeNull();

      await prisma.user.update({
        where: {
          id: user!.id,
        },
        data: {
          disabledAt: new Date(),
        },
      });

      try {
        const response = await request(app)
          .get("/api/auth/me")
          .set("Cookie", sessionCookie!)
          .expect(401);

        expect(response.body).toEqual({
          error: "Invalid or expired session",
        });
      } finally {
        await prisma.user.update({
          where: {
            id: user!.id,
          },
          data: {
            disabledAt: user!.disabledAt,
          },
        });
      }
    });
  });

  describe("POST /api/auth/logout", () => {
    it("revokes the authenticated session and clears the cookie", async () => {
      expect(sessionCookie).toBeDefined();

      const response = await request(app)
        .post("/api/auth/logout")
        .set("Origin", TEST_ORIGIN)
        .set("Cookie", sessionCookie!)
        .expect(200);

      expect(response.body.message).toBe("Logout successful");

      const cookies = response.headers["set-cookie"];

      expect(cookies).toBeDefined();
      expect(cookies[0]).toContain("fieldsync_session=");
      expect(cookies[0]).toMatch(/Max-Age=0/i);

      const { prisma } = await import("../src/lib/prisma.js");

      const loginToken = sessionCookie!.split("=")[1];

      const session = await prisma.session.findUnique({
        where: {
          tokenHash: hashSessionToken(loginToken),
        },
      });

      expect(session).not.toBeNull();
      expect(session!.revokedAt).not.toBeNull();
    });

    it("rejects the revoked session on subsequent requests", async () => {
      expect(sessionCookie).toBeDefined();

      const response = await request(app)
        .get("/api/auth/me")
        .set("Cookie", sessionCookie!)
        .expect(401);

      expect(response.body).toEqual({
        error: "Invalid or expired session",
      });
    });
  });
});
