import assert from "node:assert/strict";
import crypto from "node:crypto";
import { after, before, describe, it } from "node:test";
import request from "supertest";
import { createApp } from "../src/app.js";
import { connectToDatabase, disconnectFromDatabase } from "../src/config/database.js";
import { env } from "../src/config/env.js";
import { createAiRateLimiter } from "../src/middleware/rateLimit.middleware.js";
import { InterviewReport } from "../src/models/interviewReport.model.js";
import { TokenBlacklist } from "../src/models/tokenBlacklist.model.js";
import { User } from "../src/models/user.model.js";
import { AUTH_COOKIE_NAME } from "../src/utils/cookieOptions.js";

const app = createApp();
const runId = crypto.randomBytes(4).toString("hex");

function buildSyntheticPdfBuffer(text) {
  const escaped = text.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
  const stream = `BT\n/F1 12 Tf\n72 720 Td\n(${escaped}) Tj\nET\n`;
  const objs = [
    "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
    "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
    "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n",
    `4 0 obj\n<< /Length ${Buffer.byteLength(stream, "ascii")} >>\nstream\n${stream}endstream\nendobj\n`,
    "5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
  ];
  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  for (const o of objs) {
    offsets.push(Buffer.byteLength(pdf, "ascii"));
    pdf += o;
  }
  const xref = Buffer.byteLength(pdf, "ascii");
  pdf += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i < offsets.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(pdf, "ascii");
}

describe("Interview API unauthenticated guards", () => {
  it("rejects unauthenticated access to all /api/interviews endpoints with 401", async () => {
    const fakeId = "507f1f77bcf86cd799439011";
    const checks = await Promise.all([
      request(app).post("/api/interviews").send({}),
      request(app).get("/api/interviews"),
      request(app).get(`/api/interviews/${fakeId}`),
      request(app).patch(`/api/interviews/${fakeId}/tasks`).send({ taskKey: "day-1-task-0", completed: true }),
      request(app).delete(`/api/interviews/${fakeId}`),
    ]);
    for (const res of checks) {
      assert.equal(res.status, 401);
      assert.equal(res.body.code, "AUTH_REQUIRED");
    }
  });
});

let liveMongoReady = false;
if (env.MONGO_URI && env.JWT_SECRET?.length >= 32) {
  const probe = await connectToDatabase(env.MONGO_URI);
  liveMongoReady = probe.connected;
  if (!liveMongoReady) {
    console.warn(`[interviews.test] Skipping live MongoDB CRUD suite: ${probe.reason}`);
  } else {
    await disconnectFromDatabase();
  }
}

describe("Live MongoDB interview CRUD, upload validation & ownership", { skip: !liveMongoReady }, () => {
  const userA = {
    username: `int_${runId}_a`,
    email: `synthetic_p4_${runId}_a@example.test`,
    password: `Str0ng!Pass_${runId}`,
  };
  const userB = {
    username: `int_${runId}_b`,
    email: `synthetic_p4_${runId}_b@example.test`,
    password: `Str0ng!Pass_${runId}`,
  };
  let cookieA = "";
  let cookieB = "";
  let reportIdA = "";

  function extractCookie(headers) {
    const raw = (headers["set-cookie"] || []).find((c) => c.startsWith(`${AUTH_COOKIE_NAME}=`));
    return raw ? raw.split(";")[0] : "";
  }

  before(async () => {
    const conn = await connectToDatabase(env.MONGO_URI);
    assert.equal(conn.connected, true);
    await Promise.all([User.init(), TokenBlacklist.init(), InterviewReport.init()]);

    const regA = await request(app).post("/api/auth/register").send(userA);
    assert.equal(regA.status, 201);
    cookieA = extractCookie(regA.headers);

    const regB = await request(app).post("/api/auth/register").send(userB);
    assert.equal(regB.status, 201);
    cookieB = extractCookie(regB.headers);
  });

  after(async () => {
    try {
      const users = await User.find({ email: { $in: [userA.email, userB.email] } }).select("_id");
      const userIds = users.map((u) => u._id);
      if (userIds.length > 0) {
        await InterviewReport.deleteMany({ user: { $in: userIds } });
        await User.deleteMany({ _id: { $in: userIds } });
      }
    } finally {
      await disconnectFromDatabase();
    }
  });

  it("rejects invalid extension, invalid MIME, oversized PDF, missing JD, and invalid ObjectId", async () => {
    const badExt = await request(app)
      .post("/api/interviews")
      .set("Cookie", cookieA)
      .field("jobDescription", "A valid job description with plenty of text for testing.")
      .attach("resume", Buffer.from("%PDF-1.4 test"), { filename: "resume.txt", contentType: "application/pdf" });
    assert.equal(badExt.status, 400);
    assert.equal(badExt.body.code, "UNSUPPORTED_FILE_EXTENSION");

    const badMime = await request(app)
      .post("/api/interviews")
      .set("Cookie", cookieA)
      .field("jobDescription", "A valid job description with plenty of text for testing.")
      .attach("resume", Buffer.from("%PDF-1.4 test"), { filename: "resume.pdf", contentType: "text/plain" });
    assert.equal(badMime.status, 400);
    assert.equal(badMime.body.code, "UNSUPPORTED_MIME_TYPE");

    const oversized = await request(app)
      .post("/api/interviews")
      .set("Cookie", cookieA)
      .field("jobDescription", "A valid job description with plenty of text for testing.")
      .attach("resume", Buffer.alloc(env.MAX_RESUME_SIZE_MB * 1024 * 1024 + 1024, 0x20), {
        filename: "big.pdf",
        contentType: "application/pdf",
      });
    assert.equal(oversized.status, 400);
    assert.equal(oversized.body.code, "UPLOAD_ERROR");

    const missingJd = await request(app)
      .post("/api/interviews")
      .set("Cookie", cookieA)
      .field("selfDescription", "MERN developer");
    assert.equal(missingJd.status, 400);
    assert.equal(missingJd.body.code, "VALIDATION_ERROR");

    const invalidId = await request(app)
      .get("/api/interviews/not-a-valid-object-id")
      .set("Cookie", cookieA);
    assert.equal(invalidId.status, 400);
    assert.equal(invalidId.body.code, "VALIDATION_ERROR");
  });

  it("enforces dedicated AI rate limiting (429)", async () => {
    const strictApp = createApp({
      aiRateLimiter: createAiRateLimiter({ windowMs: 60_000, limit: 1 }),
    });
    const r1 = await request(strictApp).post("/api/interviews").set("Cookie", cookieA).send({});
    const r2 = await request(strictApp).post("/api/interviews").set("Cookie", cookieA).send({});
    assert.equal(r1.status, 400);
    assert.equal(r2.status, 429);
    assert.equal(r2.body.code, "AI_RATE_LIMITED");
  });

  it("creates report via live PDF + Gemini, prevents duplicate idempotencyKey, enforces ownership & CRUD", async () => {
    const idemKey = `idem_${runId}`;
    const pdfBuf = buildSyntheticPdfBuffer(
      "Synthetic Candidate. Skills: React, Node.js, Express, MongoDB, Git. Built RESTful web apps."
    );
    const createRes = await request(app)
      .post("/api/interviews")
      .set("Cookie", cookieA)
      .field("title", "Full-Stack Developer")
      .field("company", "Synthetic Corp")
      .field("jobDescription", "We need a Full-Stack Developer skilled in React, Node.js, Express, MongoDB, and Docker.")
      .field("idempotencyKey", idemKey)
      .attach("resume", pdfBuf, { filename: "synthetic.pdf", contentType: "application/pdf" });

    assert.equal(createRes.status, 201);
    assert.equal(createRes.body.report.isAiEstimate, true);
    reportIdA = createRes.body.report._id;

    // Duplicate click returns existing report without creating a second record
    const dupRes = await request(app)
      .post("/api/interviews")
      .set("Cookie", cookieA)
      .field("jobDescription", "We need a Full-Stack Developer skilled in React, Node.js, Express, MongoDB, and Docker.")
      .field("idempotencyKey", idemKey);
    assert.equal(dupRes.status, 200);
    assert.equal(dupRes.body.duplicate, true);
    assert.equal(dupRes.body.report._id, reportIdA);

    // Search & pagination
    const listRes = await request(app)
      .get("/api/interviews?search=Synthetic&page=1&limit=5")
      .set("Cookie", cookieA);
    assert.equal(listRes.status, 200);
    assert.equal(listRes.body.reports.length, 1);
    assert.equal(listRes.body.stats.total, 1);
    assert.equal(listRes.body.reports[0].resumeText, undefined);

    // Ownership isolation (userB cannot read, update, or delete userA's report)
    const bRead = await request(app).get(`/api/interviews/${reportIdA}`).set("Cookie", cookieB);
    const bPatch = await request(app)
      .patch(`/api/interviews/${reportIdA}/tasks`)
      .set("Cookie", cookieB)
      .send({ taskKey: "day-1-task-0", completed: true });
    const bDel = await request(app).delete(`/api/interviews/${reportIdA}`).set("Cookie", cookieB);
    assert.equal(bRead.status, 404);
    assert.equal(bPatch.status, 404);
    assert.equal(bDel.status, 404);

    // Roadmap task persistence
    const patchOn = await request(app)
      .patch(`/api/interviews/${reportIdA}/tasks`)
      .set("Cookie", cookieA)
      .send({ taskKey: "day-1-task-0", completed: true });
    assert.equal(patchOn.status, 200);
    assert.ok(patchOn.body.completedTasks.includes("day-1-task-0"));

    const patchOff = await request(app)
      .patch(`/api/interviews/${reportIdA}/tasks`)
      .set("Cookie", cookieA)
      .send({ taskKey: "day-1-task-0", completed: false });
    assert.equal(patchOff.status, 200);
    assert.equal(patchOff.body.completedTasks.includes("day-1-task-0"), false);

    // Delete owned report
    const delRes = await request(app).delete(`/api/interviews/${reportIdA}`).set("Cookie", cookieA);
    assert.equal(delRes.status, 200);
  });
});
