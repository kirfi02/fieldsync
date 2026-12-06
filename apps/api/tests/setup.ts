import dotenv from "dotenv";
import { fileURLToPath } from "node:url";

import { assertTestDatabaseConfiguration } from "./helpers/test-database.js";

// Always load the dedicated test environment before running tests.
dotenv.config({
  path: fileURLToPath(
    new URL("../../../.env.test", import.meta.url),
  ),
  override: true,
});

// Stop immediately if the database configuration is unsafe.
assertTestDatabaseConfiguration();