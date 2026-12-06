
import { Router } from "express";

import { prisma } from "../lib/prisma.js";
import { requireAuth } from "../middleware/require-auth.js";
import {
  requireOrganisationMembership,
  requireOrganisationPermission,
} from "../middleware/require-organisation-membership.js";

const router = Router();

// GET /api/organisations
// Return organisations where the authenticated user has active membership.
router.get("/", requireAuth, async (req, res) => {
  try {
    const memberships = await prisma.membership.findMany({
      where: {
        userId: req.auth!.userId,
        status: "ACTIVE",
      },
      select: {
        role: true,
        status: true,
        createdAt: true,
        organisation: {
          select: {
            id: true,
            name: true,
            slug: true,
            createdAt: true,
          },
        },
      },
      orderBy: {
        createdAt: "asc",
      },
    });

    res.status(200).json({
      organisations: memberships.map((membership) => ({
        ...membership.organisation,
        role: membership.role,
        membershipStatus: membership.status,
        joinedAt: membership.createdAt,
      })),
    });
  } catch (error) {
    console.error("Organisation listing error:", error);

    res.status(500).json({
      error: "Unable to retrieve organisations",
    });
  }
});

// GET /api/organisations/:organisationId/members
// Return organisation members to users with member-management permission.
router.get(
  "/:organisationId/members",
  requireAuth,
  requireOrganisationMembership,
  requireOrganisationPermission("MANAGE_MEMBERS"),
  async (req, res) => {
    try {
      const organisationId =
        req.organisationMembership!.organisationId;

      const memberships = await prisma.membership.findMany({
        where: {
          organisationId,
        },
        select: {
          id: true,
          role: true,
          status: true,
          createdAt: true,
          user: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
        },
        orderBy: {
          createdAt: "asc",
        },
      });

      res.status(200).json({
        members: memberships.map((membership) => ({
          membershipId: membership.id,
          userId: membership.user.id,
          name: membership.user.name,
          email: membership.user.email,
          role: membership.role,
          status: membership.status,
          joinedAt: membership.createdAt,
        })),
      });
    } catch (error) {
      console.error("Organisation member listing error:", error);

      res.status(500).json({
        error: "Unable to retrieve organisation members",
      });
    }
  },
);

// GET /api/organisations/:organisationId
// Return details only when the authenticated user has active membership.
router.get(
  "/:organisationId",
  requireAuth,
  requireOrganisationMembership,
  async (req, res) => {
    try {
      const membership = req.organisationMembership!;

      const organisation = await prisma.organisation.findUnique({
        where: {
          id: membership.organisationId,
        },
        select: {
          id: true,
          name: true,
          slug: true,
          createdAt: true,
          updatedAt: true,
        },
      });

      if (!organisation) {
        res.status(404).json({
          error: "Organisation not found",
        });
        return;
      }

      res.status(200).json({
        organisation: {
          ...organisation,
          role: membership.role,
          membershipStatus: membership.status,
        },
      });
    } catch (error) {
      console.error("Organisation retrieval error:", error);

      res.status(500).json({
        error: "Unable to retrieve organisation",
      });
    }
  },
);

export default router;
