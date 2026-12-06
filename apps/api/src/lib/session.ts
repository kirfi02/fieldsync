
import { prisma } from "./prisma.js";
import {
  generateSessionToken,
  hashSessionToken,
} from "./security.js";

const SESSION_DURATION_MS = 7 * 24 * 60 * 60 * 1000;
const ACTIVITY_UPDATE_INTERVAL_MS = 5 * 60 * 1000;

export interface AuthenticatedSession {
  sessionId: string;
  userId: string;
  email: string;
  name: string;
}

/**
 * Create a new database-backed session.
 * Only the token hash is stored in PostgreSQL.
 */
export async function createSession(userId: string): Promise<{
  token: string;
  expiresAt: Date;
}> {
  const token = generateSessionToken();
  const tokenHash = hashSessionToken(token);
  const expiresAt = new Date(Date.now() + SESSION_DURATION_MS);

  await prisma.session.create({
    data: {
      userId,
      tokenHash,
      expiresAt,
    },
  });

  return { token, expiresAt };
}

/**
 * Validate a session token and return its authenticated user.
 */
export async function validateSession(
  token: string,
): Promise<AuthenticatedSession | null> {
  const tokenHash = hashSessionToken(token);
  const now = new Date();

  const session = await prisma.session.findUnique({
    where: {
      tokenHash,
    },
    select: {
      id: true,
      userId: true,
      expiresAt: true,
      revokedAt: true,
      lastUsedAt: true,
      user: {
        select: {
          id: true,
          email: true,
          name: true,
          disabledAt: true,
        },
      },
    },
  });

  if (
    !session ||
    session.revokedAt ||
    session.expiresAt <= now ||
    session.user.disabledAt
  ) {
    return null;
  }

  const shouldUpdateActivity =
    !session.lastUsedAt ||
    now.getTime() - session.lastUsedAt.getTime() >=
      ACTIVITY_UPDATE_INTERVAL_MS;

  // Recheck the session atomically to prevent accepting
  // a session revoked or expired after the initial lookup.
  const activeSession = await prisma.session.updateMany({
    where: {
      id: session.id,
      revokedAt: null,
      expiresAt: { gt: new Date() },
    },
    data: {
      lastUsedAt: shouldUpdateActivity
        ? new Date()
        : session.lastUsedAt,
    },
  });

  if (activeSession.count !== 1) {
    return null;
  }

  return {
    sessionId: session.id,
    userId: session.user.id,
    email: session.user.email,
    name: session.user.name,
  };
}

/**
 * Revoke a session using its raw browser token.
 */
export async function revokeSession(token: string): Promise<void> {
  const tokenHash = hashSessionToken(token);

  await prisma.session.updateMany({
    where: {
      tokenHash,
      revokedAt: null,
    },
    data: {
      revokedAt: new Date(),
    },
  });
}

/**
 * Revoke every active session belonging to a user.
 */
export async function revokeAllUserSessions(
  userId: string,
): Promise<void> {
  await prisma.session.updateMany({
    where: {
      userId,
      revokedAt: null,
    },
    data: {
      revokedAt: new Date(),
    },
  });
}
