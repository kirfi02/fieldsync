
import { describe, expect, it } from "vitest";
import request from "supertest";

import { app } from "../src/app.js";

describe("Authentication API", () => {
  describe("POST /api/auth/register", () => {
    it("rejects invalid registration details", async () => {
      const response = await request(app)
        .post("/api/auth/register")
        .set("Origin", "http://localhost:5173")
        .send({
          name: "Test User",
          email: "invalid-email",
          password: "short",
          organisationName: "Test Organisation",
        })
        .expect(400);

      expect(response.body.error).toBe(
        "Invalid registration details",
      );
    });
  });

  describe("POST /api/auth/login", () => {
    it("rejects invalid login details", async () => {
      const response = await request(app)
        .post("/api/auth/login")
        .set("Origin", "http://localhost:5173")
        .send({
          email: "invalid-email",
          password: "",
        })
        .expect(400);

      expect(response.body.error).toBe(
        "Invalid login details",
      );
    });
  });

  describe("GET /api/auth/me", () => {
    it("rejects requests without an authenticated session", async () => {
      const response = await request(app)
        .get("/api/auth/me")
        .expect(401);

      expect(response.body).toEqual({
        error: "Authentication required",
      });
    });
  });
});
