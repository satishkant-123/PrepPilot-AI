import assert from "node:assert/strict";
import crypto from "node:crypto";
import { after, before, describe, it } from "node:test";
import jwt from "jsonwebtoken";
import request from "supertest";
import { createApp } from "../src/app.js";
import { connectToDatabase, disconnectFromDatabase } from "../src/config/database.js";
import { env } from "../src/config/env.js";
import { createAuthRateLimiter } from "../src/middleware/rateLimit.middleware.js";
import { TokenBlacklist } from "../src/models/tokenBlacklist.model.js";
import { User } from "../src/models/user.model.js";
import { AUTH_COOKIE_NAME } from "../src/utils/cookieOptions.js";
import { hashTokenIdentifier } from "../src/utils/jwt.js";

const runId = crypto.randomBytes(4).toString("hex");
const createdEmails = [];
const createdTokenHashes = [];

const hasLiveDb = Boolean(env.MONGO_URI && env.JWT_SECRET && env.JWT_SECRET.length >= 32);
const app = createApp();

function extractAuthCookie(setCookieHeaders = []) {
  return setCookieHeaders.find((cookie) => cookie.startsWith(`${AUTH_COOKIE_NAME}=`)) ?? "";
}

function extractCookieValue(cookieHeader) {
  return cookieHeader.split(";")[0]?.split("=")[1] ?? "";
}

describe("Live authentication & session management", { skip: !hasLiveDb }, () => {
  const baseUser = {
    username: `synth_${runId}_a`,
    email: `synthetic_p3_${runId}_a@example.test`,
    password: `Str0ng!Pass_${runId}`,
  };
  createdEmails.push(baseUser.email.toLowerCase());

  let validCookieHeader = "";
  let validTokenValue = "";

  before(async () => {
    const conn = await connectToDatabase(env.MONGO_URI);
    assert.equal(conn.connected, true, `Failed to connect to MongoDB: ${conn.reason}`);
    await Promise.all([User.init(), TokenBlacklist.init()]);
  });

  after(async () => {
    try {
      await User.deleteMany({ email: { $in: createdEmails } });
      if (createdTokenHashes.length > 0) {
        await TokenBlacklist.deleteMany({ tokenHash: { $in: createdTokenHashes } });
      }
    } finally {
      await disconnectFromDatabase();
    }
  });

  it("GET /api/health reports 200 ok when connected to MongoDB Atlas", async () => {
    const res = await request(app).get("/api/health");
    assert.equal(res.status, 200);
    assert.equal(res.body.status, "ok");
    assert.equal(res.body.database.ready, true);
    assert.equal(res.body.database.state, "connected");
    assert.equal(res.body.MONGO_URI, undefined);
  });

  it("registers a new user, sets hardened HTTP-only cookie, and hides password", async () => {
    const res = await request(app).post("/api/auth/register").send(baseUser);

    assert.equal(res.status, 201);
    assert.equal(res.body.success, true);
    assert.equal(res.body.user.username, baseUser.username);
    assert.equal(res.body.user.email, baseUser.email.toLowerCase());
    assert.equal(res.body.user.password, undefined);
    assert.equal(res.body.token, undefined);

    const cookie = extractAuthCookie(res.headers["set-cookie"]);
    assert.ok(cookie, "Expected preppilot_token cookie to be set");
    assert.match(cookie, /HttpOnly/i);
    assert.match(cookie, /SameSite=Lax/i);
    assert.match(cookie, /Path=\//i);
    assert.match(cookie, /Max-Age=/i);

    const saved = await User.findOne({ email: baseUser.email.toLowerCase() }).select("+password");
    assert.ok(saved);
    assert.notEqual(saved.password, baseUser.password);
    assert.match(saved.password, /^\$2[aby]\$/);

    const defaultFetch = await User.findOne({ email: baseUser.email.toLowerCase() });
    assert.equal(defaultFetch.password, undefined);
  });

  it("rejects duplicate email registration with 409", async () => {
    const res = await request(app).post("/api/auth/register").send({
      username: `synth_${runId}_dupemail`,
      email: `  ${baseUser.email.toUpperCase()}  `,
      password: baseUser.password,
    });
    assert.equal(res.status, 409);
    assert.equal(res.body.code, "DUPLICATE_RESOURCE");
  });

  it("rejects duplicate username registration with 409", async () => {
    const otherEmail = `synthetic_p3_${runId}_dupuser@example.test`;
    createdEmails.push(otherEmail);
    const res = await request(app).post("/api/auth/register").send({
      username: baseUser.username,
      email: otherEmail,
      password: baseUser.password,
    });
    assert.equal(res.status, 409);
    assert.equal(res.body.code, "DUPLICATE_RESOURCE");
  });

  it("handles concurrent duplicate registrations safely (one 201, one 409)", async () => {
    const raceEmail = `synthetic_p3_${runId}_race@example.test`;
    createdEmails.push(raceEmail);
    const payload = {
      username: `synth_${runId}_race`,
      email: raceEmail,
      password: baseUser.password,
    };

    const [r1, r2] = await Promise.all([
      request(app).post("/api/auth/register").send(payload),
      request(app).post("/api/auth/register").send(payload),
    ]);
    const statuses = [r1.status, r2.status].sort((a, b) => a - b);
    assert.deepEqual(statuses, [201, 409]);
  });

  it("rejects invalid email, missing fields, and weak password with 400", async () => {
    const invalidEmail = await request(app).post("/api/auth/register").send({
      username: `synth_${runId}_bad1`,
      email: "not-an-email",
      password: baseUser.password,
    });
    assert.equal(invalidEmail.status, 400);
    assert.equal(invalidEmail.body.code, "VALIDATION_ERROR");

    const missingFields = await request(app).post("/api/auth/register").send({});
    assert.equal(missingFields.status, 400);
    assert.equal(missingFields.body.code, "VALIDATION_ERROR");

    const weakPassword = await request(app).post("/api/auth/register").send({
      username: `synth_${runId}_bad2`,
      email: `synthetic_p3_${runId}_weak@example.test`,
      password: "weak",
    });
    assert.equal(weakPassword.status, 400);
    assert.equal(weakPassword.body.code, "VALIDATION_ERROR");
  });

  it("logs in successfully with normalized email", async () => {
    const res = await request(app).post("/api/auth/login").send({
      email: `  ${baseUser.email.toUpperCase()}  `,
      password: baseUser.password,
    });

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.user.email, baseUser.email.toLowerCase());
    assert.equal(res.body.user.password, undefined);

    validCookieHeader = extractAuthCookie(res.headers["set-cookie"]);
    validTokenValue = extractCookieValue(validCookieHeader);
    assert.ok(validTokenValue);
  });

  it("rejects incorrect password and unknown account with identical generic 401", async () => {
    const wrongPass = await request(app).post("/api/auth/login").send({
      email: baseUser.email,
      password: "WrongPassword!999",
    });
    const unknownAccount = await request(app).post("/api/auth/login").send({
      email: `unknown_${runId}@example.test`,
      password: baseUser.password,
    });

    assert.equal(wrongPass.status, 401);
    assert.equal(unknownAccount.status, 401);
    assert.equal(wrongPass.body.code, "INVALID_CREDENTIALS");
    assert.equal(unknownAccount.body.code, "INVALID_CREDENTIALS");
    assert.equal(wrongPass.body.message, unknownAccount.body.message);
  });

  it("rejects GET /api/auth/me without cookie and ignores Authorization Bearer header", async () => {
    const noAuth = await request(app).get("/api/auth/me");
    assert.equal(noAuth.status, 401);
    assert.equal(noAuth.body.code, "AUTH_REQUIRED");

    const bearerOnly = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${validTokenValue}`);
    assert.equal(bearerOnly.status, 401);
    assert.equal(bearerOnly.body.code, "AUTH_REQUIRED");
  });

  it("allows GET /api/auth/me with valid HTTP-only cookie", async () => {
    const res = await request(app)
      .get("/api/auth/me")
      .set("Cookie", `${AUTH_COOKIE_NAME}=${validTokenValue}`);

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.user.email, baseUser.email.toLowerCase());
    assert.equal(res.body.user.password, undefined);
  });

  it("rejects invalid and expired JWT cookies", async () => {
    const invalidRes = await request(app)
      .get("/api/auth/me")
      .set("Cookie", `${AUTH_COOKIE_NAME}=not.a.valid.jwt`);
    assert.equal(invalidRes.status, 401);
    assert.equal(invalidRes.body.code, "INVALID_TOKEN");

    const expiredToken = jwt.sign(
      { sub: "000000000000000000000001" },
      env.JWT_SECRET,
      {
        algorithm: "HS256",
        expiresIn: -10,
        jwtid: crypto.randomUUID(),
        issuer: "preppilot-ai",
        audience: "preppilot-ai-web",
      }
    );

    const expiredRes = await request(app)
      .get("/api/auth/me")
      .set("Cookie", `${AUTH_COOKIE_NAME}=${expiredToken}`);
    assert.equal(expiredRes.status, 401);
    assert.equal(expiredRes.body.code, "TOKEN_EXPIRED");
  });

  it("logs out, clears cookie, blacklists token jti, and rejects reuse", async () => {
    const decoded = jwt.decode(validTokenValue);
    const expectedHash = hashTokenIdentifier(decoded.jti);
    createdTokenHashes.push(expectedHash);

    const logoutRes = await request(app)
      .post("/api/auth/logout")
      .set("Cookie", `${AUTH_COOKIE_NAME}=${validTokenValue}`);

    assert.equal(logoutRes.status, 200);
    assert.equal(logoutRes.body.success, true);
    const clearedCookie = extractAuthCookie(logoutRes.headers["set-cookie"]);
    assert.match(clearedCookie, /preppilot_token=;/);

    const blacklisted = await TokenBlacklist.findOne({ tokenHash: expectedHash });
    assert.ok(blacklisted, "Expected revoked token hash to exist in TokenBlacklist");
    assert.ok(blacklisted.expiresAt instanceof Date);

    const reuseRes = await request(app)
      .get("/api/auth/me")
      .set("Cookie", `${AUTH_COOKIE_NAME}=${validTokenValue}`);
    assert.equal(reuseRes.status, 401);
    assert.equal(reuseRes.body.code, "TOKEN_REVOKED");
  });

  it("rejects cross-origin Referer via originGuard even without Origin header", async () => {
    const res = await request(app)
      .post("/api/auth/logout")
      .set("Referer", "https://attacker.example.com/csrf-page");

    assert.equal(res.status, 403);
    assert.equal(res.body.code, "INVALID_ORIGIN");
  });

  it("enforces rate limiting on authentication endpoints (429)", async () => {
    const strictApp = createApp({
      authRateLimiter: createAuthRateLimiter({ windowMs: 60_000, limit: 2 }),
    });

    const payload = { email: `ratelimit_${runId}@example.test`, password: "Wrong!Password1" };
    const r1 = await request(strictApp).post("/api/auth/login").send(payload);
    const r2 = await request(strictApp).post("/api/auth/login").send(payload);
    const r3 = await request(strictApp).post("/api/auth/login").send(payload);

    assert.equal(r1.status, 401);
    assert.equal(r2.status, 401);
    assert.equal(r3.status, 429);
    assert.equal(r3.body.code, "RATE_LIMITED");
  });
});
