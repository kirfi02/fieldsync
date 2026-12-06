
import { Router } from "express";

import { prisma } from "../lib/prisma.js";
import { requireAuth } from "../middleware/require-auth.js";
import {
  requireOrganisationMembership,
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
