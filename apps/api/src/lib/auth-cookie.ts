
import { parse, serialize } from "cookie";

export const SESSION_COOKIE_NAME = "fieldsync_session";

const SESSION_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
};

/**
 * Create the authentication cookie.
 */
export function createSessionCookie(
  token: string,
  expiresAt: Date,
): string {
  const maxAge = Math.max(
    0,
    Math.floor((expiresAt.getTime() - Date.now()) / 1000),
  );

  return serialize(SESSION_COOKIE_NAME, token, {
    ...SESSION_COOKIE_OPTIONS,
    expires: expiresAt,
    maxAge,
  });
}

/**
 * Clear the authentication cookie during logout.
 */
export function clearSessionCookie(): string {
  return serialize(SESSION_COOKIE_NAME, "", {
    ...SESSION_COOKIE_OPTIONS,
    expires: new Date(0),
    maxAge: 0,
  });
}

/**
 * Extract the authentication token from the request cookie header.
 */
export function getSessionToken(
  cookieHeader?: string,
): string | null {
  if (!cookieHeader) {
    return null;
  }

  try {
    const cookies = parse(cookieHeader);
    return cookies[SESSION_COOKIE_NAME] ?? null;
  } catch {
    return null;
  }
}


