
import type { NextFunction, Request, Response } from "express";
import { getSessionToken } from "../lib/auth-cookie.js";
import {
  validateSession,
  type AuthenticatedSession,
} from "../lib/session.js";

declare global {
  namespace Express {
    interface Request {
      auth?: AuthenticatedSession;
    }
  }
}

export async function requireAuth(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const token = getSessionToken(req.headers.cookie);

    if (!token) {
      res.status(401).json({
        error: "Authentication required",
      });
      return;
    }

    const session = await validateSession(token);

    if (!session) {
      res.status(401).json({
        error: "Invalid or expired session",
      });
      return;
    }

    req.auth = session;

    next();
  } catch (error) {
    console.error("Authentication middleware error:", error);

    res.status(500).json({
      error: "Authentication service unavailable",
    });
  }
}
