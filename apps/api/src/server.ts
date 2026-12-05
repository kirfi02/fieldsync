
import dotenv from "dotenv";
import { fileURLToPath } from "node:url";
import cors from "cors";
import express from "express";
import helmet from "helmet";

import { requireTrustedOrigin } from "./middleware/require-trusted-origin.js";

dotenv.config({
  path: fileURLToPath(new URL("../../../.env.local", import.meta.url)),
});

// Load modules that depend on environment variables
// only after dotenv has loaded .env.local.
const { prisma } = await import("./lib/prisma.js");
const { default: authRoutes } = await import("./routes/auth.js");

const app = express();
const PORT = Number(process.env.PORT ?? 4000);
const WEB_ORIGIN =
  process.env.WEB_ORIGIN ?? "http://localhost:5173";

// Security headers
app.use(helmet());

// Cross-origin resource sharing
app.use(
  cors({
    origin: WEB_ORIGIN,
    credentials: true,
  }),
);

// Parse JSON request bodies
app.use(express.json({ limit: "1mb" }));

// Protect state-changing requests against cross-site requests.
app.use(requireTrustedOrigin(WEB_ORIGIN));

// Authentication routes
app.use("/api/auth", authRoutes);

// API health check
app.get("/api/health", (_req, res) => {
  res.status(200).json({
    status: "healthy",
    service: "fieldsync-api",
    timestamp: new Date().toISOString(),
  });
});

// Neon PostgreSQL connection health check
app.get("/api/health/db", async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;

    res.status(200).json({
      status: "connected",
      database: "Neon PostgreSQL",
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Database connection failed:", error);

    res.status(503).json({
      status: "disconnected",
      database: "Neon PostgreSQL",
    });
  }
});

// Start API server
app.listen(PORT, () => {
  console.log(`FieldSync API running at http://localhost:${PORT}`);
});
