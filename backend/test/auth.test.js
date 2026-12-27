import assert from "node:assert/strict";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { after, before, beforeEach, describe, it } from "node:test";
import request from "supertest";
import { createApp } from "../src/app.js";
import { loadConfig } from "../src/config/env.js";
import { runMigrations } from "../src/db/migrate.js";
import { createPool } from "../src/db/pool.js";

const TEST_DB_NAME = "krikbuzz_live_test";

const baseConfig = loadConfig({ allowTestDefaults: true });
const testConfig = {
  ...baseConfig,
  nodeEnv: "test",
  db: {
    ...baseConfig.db,
    database: TEST_DB_NAME,
  },
  jwt: {
    secret: baseConfig.jwt.secret || "test-jwt-secret-that-is-definitely-long-enough-12345",
    expiresIn: "1h",
    issuer: "krikbuzz-live",
  },
  google: {
    clientId: "test-google-client-id.apps.googleusercontent.com",
    configured: true,
  },
  frontendOrigin: "http://localhost:5173",
};

// Isolated mock Google verifier used only in automated tests.
function createMockGoogleVerifier() {
  return async function mockVerify(credential) {
    if (credential === "valid-google-new") {
      return {
        sub: "google-sub-1001",
        email: "googlefan@example.com",
        name: "Google Fan",
        emailVerified: true,
      };
    }
    if (credential === "valid-google-collision") {
      return {
        sub: "google-sub-2002",
        email: "fan@example.com",
        name: "Existing Password User",
        emailVerified: true,
      };
    }
    if (credential === "unverified-email") {
      return {
        sub: "google-sub-3003",
        email: "unverified@example.com",
        name: "Unverified User",
        emailVerified: false,
      };
    }
    throw new Error("Invalid Google ID token");
  };
}

let pool;
let app;

before(async () => {
  await runMigrations({ databaseName: TEST_DB_NAME, dbConfig: testConfig.db });
  pool = createPool(testConfig.db);
  app = createApp({
    config: testConfig,
    pool,
    googleVerifier: createMockGoogleVerifier(),
    rateLimitMax: 200,
    rateLimitWindowMs: 60 * 1000,
  });
});

beforeEach(async () => {
  await pool.query("DELETE FROM users");
});

after(async () => {
  if (pool) {
    await pool.end();
  }
});

describe("Krikbuzz Live Phase 1 API", () => {
  it("GET /api/health returns status ok", async () => {
    const res = await request(app).get("/api/health");
    assert.equal(res.status, 200);
    assert.deepEqual(res.body, { status: "ok" });
  });

  it("POST /api/auth/signup creates a fan user and never leaks password_hash", async () => {
    const res = await request(app).post("/api/auth/signup").send({
      name: "Virat Fan",
      email: "  FAN@Example.com ",
      password: "Password1",
      role: "admin", // must be ignored!
    });

    assert.equal(res.status, 201);
    assert.ok(typeof res.body.token === "string" && res.body.token.length > 10);
    assert.equal(res.body.user.name, "Virat Fan");
    assert.equal(res.body.user.email, "fan@example.com");
    assert.equal(res.body.user.role, "fan");
    assert.equal("password_hash" in res.body.user, false);
    assert.equal("google_sub" in res.body.user, false);
  });

  it("POST /api/auth/signup rejects duplicate emails (case-insensitive)", async () => {
    await request(app).post("/api/auth/signup").send({
      name: "First User",
      email: "dup@example.com",
      password: "Password1",
    });

    const dup = await request(app).post("/api/auth/signup").send({
      name: "Second User",
      email: "DUP@example.com",
      password: "Password1",
    });

    assert.equal(dup.status, 409);
    assert.equal(dup.body.code, "EMAIL_EXISTS");
  });

  it("POST /api/auth/signup rejects invalid inputs", async () => {
    const badEmail = await request(app).post("/api/auth/signup").send({
      name: "User",
      email: "not-an-email",
      password: "Password1",
    });
    assert.equal(badEmail.status, 400);

    const weakPassword = await request(app).post("/api/auth/signup").send({
      name: "User",
      email: "weak@example.com",
      password: "short",
    });
    assert.equal(weakPassword.status, 400);

    const shortName = await request(app).post("/api/auth/signup").send({
      name: "A",
      email: "name@example.com",
      password: "Password1",
    });
    assert.equal(shortName.status, 400);
  });

  it("POST /api/auth/login succeeds with valid credentials and rejects wrong password generically", async () => {
    await request(app).post("/api/auth/signup").send({
      name: "Login Fan",
      email: "login@example.com",
      password: "Password1",
    });

    const ok = await request(app).post("/api/auth/login").send({
      email: "LOGIN@example.com",
      password: "Password1",
    });
    assert.equal(ok.status, 200);
    assert.ok(ok.body.token);
    assert.equal(ok.body.user.email, "login@example.com");

    const wrongPw = await request(app).post("/api/auth/login").send({
      email: "login@example.com",
      password: "WrongPassword1",
    });
    assert.equal(wrongPw.status, 401);

    const unknownEmail = await request(app).post("/api/auth/login").send({
      email: "nobody@example.com",
      password: "WrongPassword1",
    });
    assert.equal(unknownEmail.status, 401);
    assert.equal(wrongPw.body.error, unknownEmail.body.error);
  });

  it("GET /api/auth/me handles missing, invalid, expired, and valid tokens", async () => {
    const missing = await request(app).get("/api/auth/me");
    assert.equal(missing.status, 401);

    const invalid = await request(app)
      .get("/api/auth/me")
      .set("Authorization", "Bearer not-a-real-jwt");
    assert.equal(invalid.status, 401);

    const signup = await request(app).post("/api/auth/signup").send({
      name: "Token Fan",
      email: "token@example.com",
      password: "Password1",
    });

    const expiredToken = jwt.sign({ role: "fan" }, testConfig.jwt.secret, {
      algorithm: "HS256",
      subject: String(signup.body.user.id),
      issuer: testConfig.jwt.issuer,
      expiresIn: "-10s",
    });

    const expired = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${expiredToken}`);
    assert.equal(expired.status, 401);
    assert.equal(expired.body.code, "TOKEN_EXPIRED");

    const valid = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${signup.body.token}`);
    assert.equal(valid.status, 200);
    assert.deepEqual(valid.body.user, signup.body.user);
  });

  it("GET /api/admin/check denies fans (403) and allows admins (200)", async () => {
    const fanSignup = await request(app).post("/api/auth/signup").send({
      name: "Regular Fan",
      email: "regular@example.com",
      password: "Password1",
    });

    const fanCheck = await request(app)
      .get("/api/admin/check")
      .set("Authorization", `Bearer ${fanSignup.body.token}`);
    assert.equal(fanCheck.status, 403);

    const adminHash = await bcrypt.hash("AdminPass1", 10);
    const [result] = await pool.execute(
      "INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, 'admin')",
      ["Match Admin", "admin@example.com", adminHash]
    );

    const adminLogin = await request(app).post("/api/auth/login").send({
      email: "admin@example.com",
      password: "AdminPass1",
    });
    assert.equal(adminLogin.status, 200);
    assert.equal(adminLogin.body.user.id, Number(result.insertId));
    assert.equal(adminLogin.body.user.role, "admin");

    const adminCheck = await request(app)
      .get("/api/admin/check")
      .set("Authorization", `Bearer ${adminLogin.body.token}`);
    assert.equal(adminCheck.status, 200);
    assert.equal(adminCheck.body.ok, true);
    assert.equal(adminCheck.body.user.role, "admin");
  });

  it("POST /api/auth/google creates fan, returns existing by sub, rejects invalid/unverified, and detects account collisions", async () => {
    const created = await request(app).post("/api/auth/google").send({
      credential: "valid-google-new",
    });
    assert.equal(created.status, 200);
    assert.equal(created.body.user.email, "googlefan@example.com");
    assert.equal(created.body.user.role, "fan");
    assert.ok(created.body.token);

    const returning = await request(app).post("/api/auth/google").send({
      credential: "valid-google-new",
    });
    assert.equal(returning.status, 200);
    assert.equal(returning.body.user.id, created.body.user.id);

    const invalid = await request(app).post("/api/auth/google").send({
      credential: "tampered-token",
    });
    assert.equal(invalid.status, 401);

    const unverified = await request(app).post("/api/auth/google").send({
      credential: "unverified-email",
    });
    assert.equal(unverified.status, 401);

    // Create a password account first, then attempt Google sign-in with the same email.
    await request(app).post("/api/auth/signup").send({
      name: "Existing Password User",
      email: "fan@example.com",
      password: "Password1",
    });

    const collision = await request(app).post("/api/auth/google").send({
      credential: "valid-google-collision",
    });
    assert.equal(collision.status, 409);
    assert.equal(collision.body.code, "ACCOUNT_CONFLICT");
  });

  it("POST /api/auth/google returns 503 when Google is not configured", async () => {
    const unconfiguredApp = createApp({
      config: { ...testConfig, google: { clientId: "", configured: false } },
      pool,
      googleVerifier: null,
    });

    const res = await request(unconfiguredApp).post("/api/auth/google").send({
      credential: "anything",
    });
    assert.equal(res.status, 503);
    assert.equal(res.body.code, "GOOGLE_NOT_CONFIGURED");
  });

  it("persists users across backend app/pool restarts", async () => {
    const signup = await request(app).post("/api/auth/signup").send({
      name: "Persistent Fan",
      email: "persist@example.com",
      password: "Password1",
    });
    assert.equal(signup.status, 201);

    const restartedPool = createPool(testConfig.db);
    try {
      const restartedApp = createApp({
        config: testConfig,
        pool: restartedPool,
        googleVerifier: createMockGoogleVerifier(),
      });

      const me = await request(restartedApp)
        .get("/api/auth/me")
        .set("Authorization", `Bearer ${signup.body.token}`);
      assert.equal(me.status, 200);
      assert.equal(me.body.user.email, "persist@example.com");
      assert.equal(me.body.user.name, "Persistent Fan");
    } finally {
      await restartedPool.end();
    }
  });
});
