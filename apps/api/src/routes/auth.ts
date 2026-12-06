
import { randomBytes } from "node:crypto";
import { Router } from "express";
import { rateLimit } from "express-rate-limit";

import {
  LoginSchema,
  RegisterSchema,
} from "@fieldsync/shared";

import { prisma } from "../lib/prisma.js";
import {
  generateSessionToken,
  hashPassword,
  hashSessionToken,
  verifyPassword,
} from "../lib/security.js";
import {
  createSession,
  revokeSession,
} from "../lib/session.js";
import {
  clearSessionCookie,
  createSessionCookie,
  getSessionToken,
} from "../lib/auth-cookie.js";
import { requireAuth } from "../middleware/require-auth.js";

const router = Router();

const SESSION_DURATION_MS = 7 * 24 * 60 * 60 * 1000;

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: "Too many authentication attempts. Please try again later.",
  },
});

function isUniqueConstraintError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "P2002"
  );
}

function createOrganisationSlug(name: string): string {
  const base = name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 50);

  const suffix = randomBytes(4).toString("hex");

  return `${base || "organisation"}-${suffix}`;
}

// POST /api/auth/register
router.post("/register", authLimiter, async (req, res) => {
  try {
    const validation = RegisterSchema.safeParse(req.body);

    if (!validation.success) {
      res.status(400).json({
        error: "Invalid registration details",
        details: validation.error.flatten().fieldErrors,
      });
      return;
    }

    const { name, email, password, organisationName } =
      validation.data;

    const passwordHash = await hashPassword(password);
    const slug = createOrganisationSlug(organisationName);

    // Generate the raw token before the transaction.
    // Only its hash will be stored in PostgreSQL.
    const sessionToken = generateSessionToken();
    const tokenHash = hashSessionToken(sessionToken);
    const expiresAt = new Date(Date.now() + SESSION_DURATION_MS);

    const account = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          name,
          email,
          passwordHash,
        },
        select: {
          id: true,
          name: true,
          email: true,
        },
      });

      const organisation = await tx.organisation.create({
        data: {
          name: organisationName,
          slug,
        },
      });

      await tx.membership.create({
        data: {
          userId: user.id,
          organisationId: organisation.id,
          role: "OWNER",
          status: "ACTIVE",
        },
      });

      await tx.session.create({
        data: {
          userId: user.id,
          tokenHash,
          expiresAt,
        },
      });

            return { user, organisation };
    }, {
      maxWait: 10000,
      timeout: 15000,
    });

    // Set the browser cookie only after the transaction succeeds.
    res.setHeader(
      "Set-Cookie",
      createSessionCookie(sessionToken, expiresAt),
    );

    res.status(201).json({
      message: "Registration successful",
      user: account.user,
      organisation: {
        id: account.organisation.id,
        name: account.organisation.name,
        slug: account.organisation.slug,
      },
    });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      res.status(409).json({
        error: "An account with this email already exists",
      });
      return;
    }

    console.error("Registration error:", error);

    res.status(500).json({
      error: "Registration failed",
    });
  }
});

// POST /api/auth/login
router.post("/login", authLimiter, async (req, res) => {
  try {
    const validation = LoginSchema.safeParse(req.body);

    if (!validation.success) {
      res.status(400).json({
        error: "Invalid login details",
        details: validation.error.flatten().fieldErrors,
      });
      return;
    }

    const { email, password } = validation.data;

    const user = await prisma.user.findUnique({
      where: { email },
      select: {
        id: true,
        name: true,
        email: true,
        passwordHash: true,
        disabledAt: true,
      },
    });

    if (
      !user ||
      user.disabledAt ||
      !(await verifyPassword(password, user.passwordHash))
    ) {
      res.status(401).json({
        error: "Invalid email or password",
      });
      return;
    }

    const session = await createSession(user.id);

    res.setHeader(
      "Set-Cookie",
      createSessionCookie(session.token, session.expiresAt),
    );

    res.status(200).json({
      message: "Login successful",
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
      },
    });
  } catch (error) {
    console.error("Login error:", error);

    res.status(500).json({
      error: "Login failed",
    });
  }
});

// POST /api/auth/logout
router.post("/logout", async (req, res) => {
  try {
    const token = getSessionToken(req.headers.cookie);

    if (token) {
      await revokeSession(token);
    }

    res.setHeader("Set-Cookie", clearSessionCookie());

    res.status(200).json({
      message: "Logout successful",
    });
  } catch (error) {
    console.error("Logout error:", error);

    res.status(500).json({
      error: "Logout failed",
    });
  }
});

// GET /api/auth/me
router.get("/me", requireAuth, async (req, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: {
        id: req.auth!.userId,
      },
      select: {
        id: true,
        name: true,
        email: true,
        memberships: {
          where: {
            status: "ACTIVE",
          },
          select: {
            role: true,
            organisation: {
              select: {
                id: true,
                name: true,
                slug: true,
              },
            },
          },
        },
      },
    });

    if (!user) {
      res.status(401).json({
        error: "User account not found",
      });
      return;
    }

    res.status(200).json({
      user,
    });
  } catch (error) {
    console.error("Current user lookup error:", error);

    res.status(500).json({
      error: "Unable to retrieve user information",
    });
  }
});

export default router;
