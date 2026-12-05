import type { NextFunction, Request, Response } from "express";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

export function requireTrustedOrigin(allowedOrigin: string) {
  let trustedOrigin: string;

  try {
    trustedOrigin = new URL(allowedOrigin).origin;
  } catch {
    throw new Error("WEB_ORIGIN must be a valid URL");
  }

  return (
    req: Request,
    res: Response,
    next: NextFunction,
  ): void => {
    if (SAFE_METHODS.has(req.method)) {
      next();
      return;
    }

    const requestOrigin = req.get("Origin");

    if (!requestOrigin || requestOrigin !== trustedOrigin) {
      res.status(403).json({
        error: "Request origin is not allowed",
      });
      return;
    }

    next();
  };
}