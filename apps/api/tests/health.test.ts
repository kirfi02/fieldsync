
import { describe, expect, it } from "vitest";
import request from "supertest";

import { app } from "../src/app.js";

describe("GET /api/health", () => {
  it("returns a healthy API response", async () => {
    const response = await request(app)
      .get("/api/health")
      .expect(200);

    expect(response.body).toMatchObject({
      status: "healthy",
      service: "fieldsync-api",
    });

    expect(response.body.timestamp).toBeDefined();
    expect(Number.isNaN(Date.parse(response.body.timestamp))).toBe(false);
  });
});
