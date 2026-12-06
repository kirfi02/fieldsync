
import { Router } from "express";

import { prisma } from "../lib/prisma.js";
import { requireAuth } from "../middleware/require-auth.js";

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

export default router;
