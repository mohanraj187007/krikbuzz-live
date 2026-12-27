import assert from "node:assert/strict";
import http from "node:http";
import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import request from "supertest";
import { createApp } from "../src/app.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const baseConfig = {
  port: 3000,
  trustProxyHops: 0,
  serveFrontend: true,
  jwt: {
    secret: "test-jwt-secret-that-is-definitely-long-enough-12345",
    expiresIn: "1h",
    issuer: "krikbuzz-live",
  },
  google: { clientId: "", configured: false },
  // Intentionally simulate dev FRONTEND_ORIGIN mismatch (5173 vs prod server port).
  frontendOrigin: "http://localhost:5173",
  nodeEnv: "test",
};

const dummyPool = {
  async execute() {
    return [[]];
  },
};

describe("Production single-origin frontend serving", () => {
  it("throws a clear startup error when SERVE_FRONTEND is enabled and build is missing", () => {
    assert.throws(
      () =>
        createApp({
          config: { ...baseConfig, frontendDistPath: path.resolve(__dirname, "./nonexistent-dist") },
          pool: dummyPool,
        }),
      /SERVE_FRONTEND is enabled, but built frontend was not found/i
    );
  });

  it("serves real GET /, JS/CSS assets with Origin header, 404s missing assets, and protects /api", async () => {
    const app = createApp({ config: baseConfig, pool: dummyPool });
    const server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    const { port } = server.address();
    const sameOrigin = `http://127.0.0.1:${port}`;

    try {
      const root = await request(sameOrigin).get("/");
      assert.equal(root.status, 200);
      assert.match(root.headers["content-type"], /text\/html/i);
      assert.match(root.text, /<div id="root">/);
      assert.match(
        root.headers["content-security-policy"] || "",
        /style-src[^;]*https:\/\/accounts\.google\.com\/gsi\/style/i
      );

      // Parse the ACTUAL script and stylesheet URLs referenced by frontend/dist/index.html.
      const jsMatch = root.text.match(/src="(\/assets\/[^"]+\.js)"/);
      const cssMatch = root.text.match(/href="(\/assets\/[^"]+\.css)"/);
      assert.ok(jsMatch, "Expected built JS <script> URL in index.html");
      assert.ok(cssMatch, "Expected built CSS <link> URL in index.html");

      // Send same-origin `Origin` header exactly like browsers do for Vite `crossorigin` tags.
      const jsRes = await request(sameOrigin).get(jsMatch[1]).set("Origin", sameOrigin);
      assert.equal(jsRes.status, 200);
      assert.match(jsRes.headers["content-type"], /javascript/i);
      assert.ok(jsRes.text.length > 100);

      const cssRes = await request(sameOrigin).get(cssMatch[1]).set("Origin", sameOrigin);
      assert.equal(cssRes.status, 200);
      assert.match(cssRes.headers["content-type"], /text\/css/i);
      assert.ok(cssRes.text.length > 100);

      // Unknown asset MUST return 404, NOT SPA HTML.
      const missingAsset = await request(sameOrigin).get("/assets/does-not-exist.js");
      assert.equal(missingAsset.status, 404);
      assert.doesNotMatch(missingAsset.headers["content-type"] || "", /text\/html/i);

      // Frontend SPA route returns index.html.
      const spaRes = await request(sameOrigin).get("/dashboard");
      assert.equal(spaRes.status, 200);
      assert.match(spaRes.headers["content-type"], /text\/html/i);

      // Same-origin /api/health returns exact contract.
      const health = await request(sameOrigin).get("/api/health").set("Origin", sameOrigin);
      assert.equal(health.status, 200);
      assert.deepEqual(health.body, { status: "ok" });

      // Cross-origin untrusted API request MUST still be blocked with 403.
      const blockedCors = await request(sameOrigin)
        .get("/api/health")
        .set("Origin", "https://evil.example");
      assert.equal(blockedCors.status, 403);
      assert.equal(blockedCors.body.code, "CORS_FORBIDDEN");

      // Unknown /api route must return 404 JSON, never HTML.
      const unknownApi = await request(sameOrigin).get("/api/does-not-exist");
      assert.equal(unknownApi.status, 404);
      assert.match(unknownApi.headers["content-type"], /application\/json/i);
      assert.equal(unknownApi.body.code, "NOT_FOUND");

      // Protected API stays protected (401 without token).
      const protectedRes = await request(sameOrigin).get("/api/auth/me");
      assert.equal(protectedRes.status, 401);
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }
  });
});
