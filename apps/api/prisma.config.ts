import dotenv from "dotenv";
import { fileURLToPath } from "node:url";
import { defineConfig, env } from "prisma/config";

const isTestEnvironment = process.env.NODE_ENV === "test";

dotenv.config({
  path: fileURLToPath(
    new URL(
      isTestEnvironment ? "../../.env.test" : "../../.env.local",
      import.meta.url,
    ),
  ),
});

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    url: env("DATABASE_URL_UNPOOLED"),
  },
});