
import type { NextFunction, Request, Response } from "express";

import {
  MembershipRole,
  type MembershipStatus,
} from "../generated/prisma/enums.js";
import {
  hasOrganisationPermission,
  type OrganisationPermission,
} from "../lib/organisation-permissions.js";
import { prisma } from "../lib/prisma.js";

export interface OrganisationMembership {
  id: string;
  userId: string;
  organisationId: string;
  role: MembershipRole;
  status: MembershipStatus;
}

declare global {
  namespace Express {
    interface Request {
      organisationMembership?: OrganisationMembership;
    }
  }
}

/**
 * Verify that the authenticated user has active membership
 * in the organisation identified by req.params.organisationId.
 */
export async function requireOrganisationMembership(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) {
      res.status(401).json({
        error: "Authentication required",
      });
      return;
    }

    const organisationParam = req.params.organisationId;
    const organisationId = Array.isArray(organisationParam)
      ? organisationParam[0]
      : organisationParam;

    if (!organisationId) {
      res.status(400).json({
        error: "Organisation ID is required",
      });
      return;
    }

    const membership = await prisma.membership.findUnique({
      where: {
        userId_organisationId: {
          userId: req.auth.userId,
          organisationId,
        },
      },
      select: {
        id: true,
        userId: true,
        organisationId: true,
        role: true,
        status: true,
      },
    });

    if (!membership || membership.status !== "ACTIVE") {
      res.status(403).json({
        error: "You do not have access to this organisation",
      });
      return;
    }

    req.organisationMembership = membership;

    next();
  } catch (error) {
    console.error("Organisation membership middleware error:", error);

    res.status(500).json({
      error: "Unable to verify organisation membership",
    });
  }
}

/**
 * Restrict access to specified organisation roles.
 */
export function requireOrganisationRole(
  ...allowedRoles: MembershipRole[]
) {
  return (
    req: Request,
    res: Response,
    next: NextFunction,
  ): void => {
    if (!req.organisationMembership) {
      res.status(403).json({
        error: "Organisation membership is required",
      });
      return;
    }

    if (!allowedRoles.includes(req.organisationMembership.role)) {
      res.status(403).json({
        error: "You do not have permission to perform this action",
      });
      return;
    }

    next();
  };
}

/**
 * Restrict access using the central organisation permission policy.
 */
export function requireOrganisationPermission(
  permission: OrganisationPermission,
) {
  return (
    req: Request,
    res: Response,
    next: NextFunction,
  ): void => {
    if (!req.organisationMembership) {
      res.status(403).json({
        error: "Organisation membership is required",
      });
      return;
    }

    if (
      !hasOrganisationPermission(
        req.organisationMembership.role,
        permission,
      )
    ) {
      res.status(403).json({
        error: "You do not have permission to perform this action",
      });
      return;
    }

    next();
  };
}
