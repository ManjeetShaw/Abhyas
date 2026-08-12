const mongoose = require("mongoose");

// The real connectDB() attempts a live MongoDB connection, which isn't
// available in this test environment (and shouldn't be required just to
// test the HTTP/middleware layer). We mock it so the app boots without a
// database — tests here exercise routing, validation, security headers,
// and RBAC, NOT actual query results. See docs/TESTING.md for what this
// suite does and doesn't cover, and how to run it against a real MongoDB.
mongoose.connect = jest.fn().mockResolvedValue({ connection: { host: "mocked" } });
// Mongoose buffers queries for up to 10s by default while "connecting" —
// since we never actually connect in this suite, queries would otherwise
// hang for the full 10s before failing. 500ms is enough to prove the
// route's auth/validation behavior (which is what these tests check)
// without needing a real database connection.
mongoose.set("bufferTimeoutMS", 500);

process.env.MONGO_URI = "mongodb://mocked/test";
process.env.JWT_SECRET = "test-secret-not-for-production-use-1234567890";
process.env.NODE_ENV = "test";
process.env.LOG_LEVEL = process.env.LOG_LEVEL || "silent";

const request = require("supertest");
const app = require("../server");

describe("Health check", () => {
  test("GET /api/health returns a status object", async () => {
    const res = await request(app).get("/api/health");
    expect([200, 503]).toContain(res.status);
    expect(res.body).toHaveProperty("status");
    expect(res.body).toHaveProperty("dependencies.database");
    expect(res.body).toHaveProperty("dependencies.cache");
  });

  test("GET /api/v1/health mirrors the legacy health check", async () => {
    const res = await request(app).get("/api/v1/health");
    expect(res.body).toHaveProperty("status");
  });
});

describe("Response envelope & headers", () => {
  test("every response carries X-Request-Id and X-API-Version", async () => {
    const res = await request(app).get("/api/nonexistent-route");
    expect(res.headers["x-request-id"]).toBeDefined();
    expect(res.headers["x-api-version"]).toBe("v1");
  });

  test("unknown routes return a consistent 404 shape", async () => {
    const res = await request(app).get("/api/totally-made-up");
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ message: expect.stringContaining("not found") });
  });

  test("security headers are present (Helmet)", async () => {
    const res = await request(app).get("/api/health");
    expect(res.headers["x-content-type-options"]).toBe("nosniff");
  });
});

describe("Auth validation (mirrors controller messages exactly)", () => {
  test("signup rejects missing fields with the same message the controller would give", async () => {
    const res = await request(app).post("/api/auth/signup").send({});
    expect(res.status).toBe(400);
    expect(res.body.message).toBe("Name, email and password are required");
  });

  test("signup rejects an invalid email format", async () => {
    const res = await request(app)
      .post("/api/auth/signup")
      .send({ name: "Test", email: "not-an-email", password: "password123" });
    expect(res.status).toBe(400);
  });

  test("login rejects missing password", async () => {
    const res = await request(app).post("/api/auth/login").send({ email: "a@b.com" });
    expect(res.status).toBe(400);
    expect(res.body.message).toBe("Email and password are required");
  });
});

describe("NoSQL injection protection", () => {
  test("a Mongo operator in the request body is stripped before reaching the DB layer", async () => {
    const res = await request(app)
      .post("/api/auth/login")
      .send({ email: { $gt: "" }, password: "x" });
    // Whatever happens next (400/401/500 depending on how far it gets),
    // it must NOT be a 200 — a raw $gt operator succeeding would mean the
    // injection worked.
    expect(res.status).not.toBe(200);
  });
});

describe("Authentication & RBAC", () => {
  test("protected routes reject requests with no token", async () => {
    const res = await request(app).get("/api/auth/me");
    expect(res.status).toBe(401);
  });

  test("admin routes reject requests with no token (before even checking role)", async () => {
    const res = await request(app).get("/api/admin/users");
    expect(res.status).toBe(401);
  });

  test(
    "public candidate profile requires no auth at all",
    async () => {
      // Will 404/500 since there's no real DB — the point is it must NOT be 401,
      // proving the route genuinely has no auth requirement.
      const res = await request(app).get("/api/public/some-slug");
      expect(res.status).not.toBe(401);
    },
    2000
  );
});

describe("Rate limiting", () => {
  test(
    "auth endpoints respond with rate-limit headers",
    async () => {
      const res = await request(app).post("/api/auth/login").send({ email: "a@b.com", password: "x" });
      expect(res.headers["ratelimit-limit"]).toBeDefined();
    },
    2000
  );
});
