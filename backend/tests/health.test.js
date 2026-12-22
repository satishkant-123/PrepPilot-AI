import assert from "node:assert/strict";
import { describe, it } from "node:test";
import request from "supertest";
import { createApp } from "../src/app.js";
import {
  assertProductionEnv,
  getMissingEnvWarnings,
  loadEnv,
} from "../src/config/env.js";
import { createApiRateLimiter } from "../src/middleware/rateLimit.middleware.js";
import { InterviewReport } from "../src/models/interviewReport.model.js";
import { TokenBlacklist } from "../src/models/tokenBlacklist.model.js";
import { User } from "../src/models/user.model.js";
import { escapeHtml } from "../src/utils/sanitize.js";

const app = createApp();

describe("Health & Express 5 scaffold", () => {
  it("GET /api/health returns 503 degraded when database is not connected", async () => {
    const res = await request(app).get("/api/health");

    assert.equal(res.status, 503);
    assert.equal(res.body.status, "degraded");
    assert.equal(res.body.service, "preppilot-ai-api");
    assert.equal(res.body.database.ready, false);
    assert.equal(res.body.database.state, "disconnected");
    assert.equal(typeof res.body.environment, "string");
    assert.equal(typeof res.body.timestamp, "string");

    // Ensure no sensitive fields leak
    assert.equal(res.body.MONGO_URI, undefined);
    assert.equal(res.body.JWT_SECRET, undefined);
    assert.equal(res.body.GOOGLE_GENAI_API_KEY, undefined);
  });

  it("returns JSON 404 for unmatched /api/* routes", async () => {
    const res = await request(app).get("/api/does-not-exist");

    assert.equal(res.status, 404);
    assert.equal(res.body.success, false);
    assert.equal(res.body.code, "NOT_FOUND");
  });

  it("rejects cross-origin state-changing API requests via originGuard", async () => {
    const res = await request(app)
      .post("/api/health")
      .set("Origin", "https://malicious.example.com")
      .send({});

    assert.equal(res.status, 403);
    assert.equal(res.body.code, "CORS_FORBIDDEN");
  });

  it("allows same-origin SPA shell even when Origin header is present", async () => {
    const res = await request(app)
      .get("/")
      .set("Origin", "http://127.0.0.1:9999");

    assert.notEqual(res.status, 403);
  });

  it("returns 400 on malformed JSON payloads", async () => {
    const res = await request(app)
      .post("/api/health")
      .set("Content-Type", "application/json")
      .send("{invalid-json");

    assert.equal(res.status, 400);
    assert.equal(res.body.code, "INVALID_JSON");
  });

  it("excludes GET /api/health from global API rate limiting while limiting normal API routes", async () => {
    const limitedApp = createApp({
      apiRateLimiter: createApiRateLimiter({ windowMs: 60_000, limit: 2 }),
    });

    // Repeated GET /api/health requests must never receive 429 (still report DB readiness 503)
    for (let i = 0; i < 5; i += 1) {
      const healthRes = await request(limitedApp).get("/api/health");
      assert.equal(healthRes.status, 503);
      assert.notEqual(healthRes.status, 429);
    }

    // Normal API routes must still be throttled after limit is reached
    const r1 = await request(limitedApp).get("/api/does-not-exist");
    const r2 = await request(limitedApp).get("/api/does-not-exist");
    const r3 = await request(limitedApp).get("/api/does-not-exist");
    assert.equal(r1.status, 404);
    assert.equal(r2.status, 404);
    assert.equal(r3.status, 429);
    assert.equal(r3.body.code, "RATE_LIMITED");
  });
});

describe("Environment validation", () => {
  it("reports warnings when external-service variables are missing", () => {
    const config = loadEnv({
      NODE_ENV: "development",
      PORT: "3000",
      MONGO_URI: "",
      JWT_SECRET: "",
      GOOGLE_GENAI_API_KEY: "",
      GEMINI_MODEL: "",
      CLIENT_ORIGIN: "http://localhost:5173",
    });

    const warnings = getMissingEnvWarnings(config);
    assert.ok(warnings.some((msg) => msg.includes("MONGO_URI")));
    assert.ok(warnings.some((msg) => msg.includes("JWT_SECRET")));
    assert.ok(warnings.some((msg) => msg.includes("GOOGLE_GENAI_API_KEY")));
    assert.ok(warnings.some((msg) => msg.includes("GEMINI_MODEL")));
  });

  it("throws when PORT is invalid", () => {
    assert.throws(() => loadEnv({ PORT: "not-a-port" }), /Invalid environment configuration/);
  });

  it("fails strict production check when MONGO_URI or strong JWT_SECRET is missing", () => {
    const prodConfig = loadEnv({
      NODE_ENV: "production",
      PORT: "3000",
      MONGO_URI: "",
      JWT_SECRET: "short",
    });

    assert.throws(() => assertProductionEnv(prodConfig), /Production environment check failed/);
  });

  it("enforces Secure cookies by default in production", () => {
    const prodConfig = loadEnv({
      NODE_ENV: "production",
      PORT: "3000",
      MONGO_URI: "mongodb+srv://placeholder.example.net/preppilot_ai",
      JWT_SECRET: "a".repeat(32),
      GOOGLE_GENAI_API_KEY: "placeholder-key",
      CLIENT_ORIGIN: "https://preppilot-ai.example.com",
    });

    assert.equal(prodConfig.cookieSecure, true);
    assert.equal(prodConfig.COOKIE_SAME_SITE, "lax");
    assert.doesNotThrow(() => assertProductionEnv(prodConfig));
  });

  it("rejects incomplete or insecure production environment settings", () => {
    const baseProd = {
      NODE_ENV: "production",
      PORT: "10000",
      MONGO_URI: "mongodb+srv://placeholder.example.net/preppilot_ai",
      JWT_SECRET: "a".repeat(32),
      GOOGLE_GENAI_API_KEY: "placeholder-key",
      CLIENT_ORIGIN: "https://preppilot-ai.example.com",
      COOKIE_SECURE: "true",
    };

    assert.throws(
      () => assertProductionEnv(loadEnv({ ...baseProd, GOOGLE_GENAI_API_KEY: "" })),
      /GOOGLE_GENAI_API_KEY/
    );
    assert.throws(
      () => assertProductionEnv(loadEnv({ ...baseProd, MONGO_URI: "invalid-scheme://host" })),
      /MONGO_URI/
    );
    assert.throws(
      () => assertProductionEnv(loadEnv({ ...baseProd, CLIENT_ORIGIN: "*" })),
      /CLIENT_ORIGIN/
    );
    assert.throws(
      () => assertProductionEnv(loadEnv({ ...baseProd, COOKIE_SECURE: "false" })),
      /COOKIE_SECURE/
    );
  });
});

describe("Mongoose model contracts", () => {
  it("User model excludes password from default queries", () => {
    assert.equal(User.schema.path("password").options.select, false);
  });

  it("TokenBlacklist model configures a TTL index on expiresAt", () => {
    const indexes = TokenBlacklist.schema.indexes();
    const ttlIndex = indexes.find(
      ([fields, options]) => fields.expiresAt === 1 && options.expireAfterSeconds === 0
    );
    assert.ok(ttlIndex, "Expected TTL index { expiresAt: 1 } with expireAfterSeconds: 0");
  });

  it("InterviewReport model indexes user history newest-first", () => {
    const indexes = InterviewReport.schema.indexes();
    const historyIndex = indexes.find(
      ([fields]) => fields.user === 1 && fields.createdAt === -1
    );
    assert.ok(historyIndex, "Expected compound index { user: 1, createdAt: -1 }");
  });
});

describe("Security utilities", () => {
  it("escapes HTML special characters safely", () => {
    assert.equal(
      escapeHtml('<script>alert("xss" & \'test\')</script>'),
      "&lt;script&gt;alert(&quot;xss&quot; &amp; &#39;test&#39;)&lt;/script&gt;"
    );
  });
});
