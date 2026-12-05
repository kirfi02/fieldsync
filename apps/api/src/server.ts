
import dotenv from "dotenv";
import { fileURLToPath } from "node:url";
import cors from "cors";
import express from "express";
import helmet from "helmet";

dotenv.config({
  path: fileURLToPath(new URL("../../../.env.local", import.meta.url)),
});

// Load Prisma only after environment variables are available.
const { prisma } = await import("./lib/prisma.js");

const app = express();
const PORT = Number(process.env.PORT ?? 4000);

app.use(helmet());

app.use(
  cors({
    origin: "http://localhost:5173",
    credentials: true,
  }),
);

app.use(express.json({ limit: "1mb" }));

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

app.listen(PORT, () => {
  console.log(`FieldSync API running at http://localhost:${PORT}`);
});
