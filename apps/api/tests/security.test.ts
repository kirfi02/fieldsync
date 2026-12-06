
import { describe, expect, it } from "vitest";
import request from "supertest";

import { app } from "../src/app.js";

describe("Trusted origin protection", () => {
  it("rejects requests from an untrusted origin", async () => {
    const response = await request(app)
      .post("/api/auth/logout")
      .set("Origin", "http://malicious-site.example")
      .expect(403);

    expect(response.body).toEqual({
      error: "Request origin is not allowed",
    });
  });

  it("allows requests from the trusted origin", async () => {
    const response = await request(app)
      .post("/api/auth/logout")
      .set("Origin", "http://localhost:5173")
      .expect(200);

    expect(response.body).toEqual({
      message: "Logout successful",
    });
  });
});
