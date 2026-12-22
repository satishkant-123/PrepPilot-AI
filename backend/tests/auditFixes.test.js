import assert from "node:assert/strict";
import crypto from "node:crypto";
import { describe, it } from "node:test";
import request from "supertest";
import { createApp } from "../src/app.js";
import { env } from "../src/config/env.js";
import { createAiConcurrencyGuard } from "../src/middleware/aiGuard.middleware.js";
import { TokenBlacklist } from "../src/models/tokenBlacklist.model.js";
import { createPdfRenderer } from "../src/services/pdfGenerator.service.js";
import { AUTH_COOKIE_NAME } from "../src/utils/cookieOptions.js";
import { signAuthToken } from "../src/utils/jwt.js";
import { loginSchema, registerSchema } from "../src/validators/auth.validator.js";

const app = createApp();

describe("Phase 7.2 independent audit regression tests", () => {
  it("enforces bcrypt 72 UTF-8 byte limit on Unicode passwords for register and login", () => {
    // 25 4-byte emojis = 100 UTF-8 bytes, while JS string .length is only 50!
    const multiBytePassword = "Aa1!" + "🔐".repeat(18);
    assert.ok(multiBytePassword.length <= 72, "JS length should be <= 72 for this test");
    assert.ok(
      Buffer.byteLength(multiBytePassword, "utf8") > 72,
      "UTF-8 byte length must exceed 72"
    );

    const reg = registerSchema.safeParse({
      username: "unicode_tester",
      email: "unicode@example.test",
      password: multiBytePassword,
    });
    assert.equal(reg.success, false);
    assert.ok(reg.error.issues.some((i) => /72 UTF-8 bytes/i.test(i.message)));

    const log = loginSchema.safeParse({
      email: "unicode@example.test",
      password: multiBytePassword,
    });
    assert.equal(log.success, false);
    assert.ok(log.error.issues.some((i) => /72 UTF-8 bytes/i.test(i.message)));
  });

  it("returns HTTP 413 PAYLOAD_TOO_LARGE for oversized JSON request bodies", async () => {
    const oversizedPayload = JSON.stringify({ data: "x".repeat(1024 * 1024 + 10_000) });
    const res = await request(app)
      .post("/api/auth/login")
      .set("Content-Type", "application/json")
      .send(oversizedPayload);

    assert.equal(res.status, 413);
    assert.equal(res.body.code, "PAYLOAD_TOO_LARGE");
  });

  it("sets Cache-Control: no-store on auth and private interview API responses", async () => {
    const authRes = await request(app).get("/api/auth/me");
    assert.equal(authRes.status, 401);
    assert.equal(authRes.headers["cache-control"], "no-store");

    const intRes = await request(app).get("/api/interviews");
    assert.equal(intRes.status, 401);
    assert.equal(intRes.headers["cache-control"], "no-store");
  });

  it("fails logout with 503 LOGOUT_REVOCATION_FAILED if TokenBlacklist write throws", async (t) => {
    if (!env.JWT_SECRET || env.JWT_SECRET.length < 32) {
      t.skip("JWT_SECRET not configured");
      return;
    }

    const { token } = signAuthToken("507f1f77bcf86cd799439011");
    const originalUpdateOne = TokenBlacklist.updateOne;
    TokenBlacklist.updateOne = async () => {
      throw new Error("Simulated MongoDB write failure");
    };

    try {
      const res = await request(app)
        .post("/api/auth/logout")
        .set("Cookie", `${AUTH_COOKIE_NAME}=${token}`);

      assert.equal(res.status, 503);
      assert.equal(res.body.code, "LOGOUT_REVOCATION_FAILED");
    } finally {
      TokenBlacklist.updateOne = originalUpdateOne;
    }
  });

  it("bounds global AI concurrency and releases slots cleanly", () => {
    const guard = createAiConcurrencyGuard(1);
    const makeRes = () => {
      const listeners = {};
      return {
        on(event, fn) {
          listeners[event] = fn;
        },
        emit(event) {
          listeners[event]?.();
        },
      };
    };

    let err1;
    const res1 = makeRes();
    guard.middleware({}, res1, (err) => {
      err1 = err;
    });
    assert.equal(err1, undefined);
    assert.equal(guard.getInFlight(), 1);

    let err2;
    guard.middleware({}, makeRes(), (err) => {
      err2 = err;
    });
    assert.equal(err2?.statusCode, 503);
    assert.equal(err2?.code, "AI_BUSY");

    // Releasing first response frees the slot
    res1.emit("finish");
    assert.equal(guard.getInFlight(), 0);
  });

  it("expires queued PDF jobs cleanly without invoking renderFn", async () => {
    let renderedJobs = 0;
    const renderer = createPdfRenderer({
      maxConcurrent: 1,
      maxQueue: 3,
      queueTimeoutMs: 25,
      renderFn: async (html) => {
        renderedJobs += 1;
        await new Promise((resolve) => setTimeout(resolve, 90));
        return Buffer.from(`${html}-${crypto.randomBytes(2).toString("hex")}`);
      },
    });

    const p1 = renderer.renderHtml("first");
    const p2 = renderer.renderHtml("second");

    await assert.rejects(() => p2, { code: "PDF_QUEUE_TIMEOUT", statusCode: 503 });
    await p1;
    await new Promise((resolve) => setImmediate(resolve));
    assert.equal(renderedJobs, 1, "Expired queued job must not execute renderFn");
    assert.equal(renderer.getStats().active, 0);
    assert.equal(renderer.getStats().queued, 0);
  });
});
