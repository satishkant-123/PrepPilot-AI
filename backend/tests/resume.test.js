import assert from "node:assert/strict";
import crypto from "node:crypto";
import { after, before, describe, it } from "node:test";
import { PDFParse } from "pdf-parse";
import request from "supertest";
import { createApp } from "../src/app.js";
import { connectToDatabase, disconnectFromDatabase } from "../src/config/database.js";
import { env } from "../src/config/env.js";
import { InterviewReport } from "../src/models/interviewReport.model.js";
import { TailoredResume } from "../src/models/tailoredResume.model.js";
import { User } from "../src/models/user.model.js";
import {
  createPdfRenderer,
  pdfRenderer,
  sanitizePdfFilename,
} from "../src/services/pdfGenerator.service.js";
import {
  buildResumeJsonSchema,
  generateTailoredResumeContent,
} from "../src/services/resumeAi.service.js";
import { renderResumeHtml } from "../src/services/resumeTemplate.js";
import { AUTH_COOKIE_NAME } from "../src/utils/cookieOptions.js";

const SYNTHETIC_RESUME_CONTENT = {
  contact: {
    fullName: "Jordan Sample",
    email: "jordan.sample@example.test",
    phone: "+1 555 010 2030",
    location: "Bengaluru, India",
    linkedin: "https://linkedin.com/in/jordan-sample",
    github: "https://github.com/jordan-sample",
    portfolio: "",
  },
  summary:
    "Full-stack developer focused on React, Node.js, Express, and MongoDB with hands-on experience building RESTful APIs and responsive web interfaces.",
  technicalSkills: [
    { category: "Languages", items: ["JavaScript", "SQL", "HTML", "CSS"] },
    { category: "Frameworks", items: ["React", "Node.js", "Express", "Tailwind CSS"] },
    { category: "Databases & Tools", items: ["MongoDB", "Mongoose", "Git", "Vite"] },
  ],
  workExperience: [
    {
      company: "Synthetic Software Labs",
      role: "Software Engineering Intern",
      location: "Remote",
      period: "May 2025 - Aug 2025",
      highlights: [
        "Built REST API endpoints using Node.js, Express, and MongoDB with Zod request validation.",
        "Implemented responsive dashboard screens in React and Tailwind CSS.",
      ],
    },
  ],
  projects: [
    {
      name: "TaskFlow Tracker",
      techStack: ["React", "Express", "MongoDB"],
      link: "https://github.com/jordan-sample/taskflow",
      highlights: [
        "Created CRUD task workflows with HTTP-only JWT authentication and role scoping.",
      ],
    },
  ],
  education: [
    {
      institution: "Example Institute of Technology",
      degree: "B.Tech",
      field: "Computer Science and Engineering",
      period: "2022 - 2026",
      details: "CGPA: 8.6 / 10",
    },
  ],
  certifications: [
    { name: "MongoDB Developer Associate (Synthetic)", issuer: "Example Academy", year: "2025" },
  ],
  achievements: [
    "Finalist at Example Campus Hackathon 2025 (out of 60 teams).",
  ],
};

describe("Resume templates, HTML escaping & filename safety", () => {
  it("renders both modern and classic A4 HTML templates with all sections", () => {
    const modern = renderResumeHtml(SYNTHETIC_RESUME_CONTENT, "modern");
    const classic = renderResumeHtml(SYNTHETIC_RESUME_CONTENT, "classic");

    for (const html of [modern, classic]) {
      assert.ok(html.includes("@page { size: A4;"));
      assert.ok(html.includes("Jordan Sample"));
      assert.ok(html.includes("Professional Summary"));
      assert.ok(html.includes("Technical Skills"));
      assert.ok(html.includes("Work Experience"));
      assert.ok(html.includes("Projects"));
      assert.ok(html.includes("Education"));
      assert.ok(html.includes("Certifications"));
      assert.ok(html.includes("Achievements"));
      assert.equal(html.includes("<script"), false);
      assert.equal(html.includes("fonts.googleapis.com"), false);
    }
    assert.ok(modern.includes("#4f46e5"));
    assert.ok(classic.includes("Georgia"));
  });

  it("escapes XSS payloads and strips unsafe javascript: links", () => {
    const xssContent = {
      ...SYNTHETIC_RESUME_CONTENT,
      contact: {
        ...SYNTHETIC_RESUME_CONTENT.contact,
        fullName: '<script>alert("xss")</script>Jordan',
        linkedin: "javascript:alert(1)",
        github: "https://github.com/safe-user",
      },
      summary: '<img src=x onerror="alert(1)"> Summary text',
    };
    const html = renderResumeHtml(xssContent, "modern");
    assert.equal(html.includes("<script>"), false);
    assert.equal(html.includes('onerror="alert(1)"'), false);
    assert.equal(html.includes("javascript:alert"), false);
    assert.ok(html.includes("&lt;script&gt;"));
    assert.ok(html.includes("https://github.com/safe-user"));
  });

  it("sanitizes PDF download filenames safely", () => {
    assert.equal(
      sanitizePdfFilename('../Jordan "Dev"/Resume!!.pdf'),
      "PrepPilot-Resume-Jordan-Dev-Resume-pdf.pdf"
    );
    assert.equal(sanitizePdfFilename(""), "PrepPilot-Resume-Resume.pdf");
  });
});

describe("Resume AI service (mocked deterministic checks)", () => {
  it("excludes contact details from Gemini JSON schema and strips heavy constraints", () => {
    const schema = buildResumeJsonSchema();
    assert.equal(schema.properties.contact, undefined);
    assert.equal(schema.$schema, undefined);
    assert.ok(schema.properties.summary);
    assert.ok(schema.properties.technicalSkills);
    assert.ok(schema.properties.workExperience);
    assert.ok(schema.properties.projects);
    assert.ok(schema.properties.education);
    assert.ok(schema.properties.certifications);
    assert.ok(schema.properties.achievements);
  });

  it("validates structured mocked AI resume JSON cleanly", async () => {
    const { contact: _ignored, ...aiSections } = SYNTHETIC_RESUME_CONTENT;
    const mockClient = {
      models: {
        generateContent: async () => ({ text: JSON.stringify(aiSections) }),
      },
    };
    const result = await generateTailoredResumeContent(
      {
        targetRole: "Junior Full-Stack Developer",
        jobDescription: "React, Node.js, Express, MongoDB.",
        resumeText: "Candidate built MERN task app.",
        selfDescription: "",
      },
      { client: mockClient, model: "mock-resume-model" }
    );
    assert.equal(result.model, "mock-resume-model");
    assert.equal(result.content.contact, undefined);
    assert.equal(result.content.technicalSkills.length, 3);
  });

  it("rejects invalid AI resume JSON with 502 AI_INVALID_RESPONSE", async () => {
    const mockClient = {
      models: {
        generateContent: async () => ({ text: JSON.stringify({ summary: "too short" }) }),
      },
    };
    await assert.rejects(
      () =>
        generateTailoredResumeContent(
          { jobDescription: "Valid JD", resumeText: "Valid resume" },
          { client: mockClient, maxRetries: 0 }
        ),
      { code: "AI_INVALID_RESPONSE", statusCode: 502 }
    );
  });

  it("cancels underlying Gemini request signal on timeout", async () => {
    let capturedSignal;
    const mockClient = {
      models: {
        generateContent: ({ config }) => {
          capturedSignal = config?.abortSignal;
          return new Promise((resolve) => setTimeout(() => resolve({ text: "{}" }), 500));
        },
      },
    };
    await assert.rejects(
      () =>
        generateTailoredResumeContent(
          { jobDescription: "Valid JD", resumeText: "Valid resume" },
          { client: mockClient, timeoutMs: 40, maxRetries: 0 }
        ),
      { code: "AI_TIMEOUT", statusCode: 504 }
    );
    assert.ok(capturedSignal instanceof AbortSignal);
    assert.equal(capturedSignal.aborted, true);
  });
});

describe("PDF renderer concurrency limits & real Puppeteer A4 export", () => {
  it("enforces maxConcurrent = 1 and rejects overflow beyond maxQueue", async () => {
    const renderer = createPdfRenderer({
      maxConcurrent: 1,
      maxQueue: 1,
      renderFn: async (html) => {
        await new Promise((resolve) => setTimeout(resolve, 40));
        return Buffer.from(html);
      },
    });

    const p1 = renderer.renderHtml("one");
    const p2 = renderer.renderHtml("two");
    await assert.rejects(() => renderer.renderHtml("three"), {
      code: "PDF_QUEUE_FULL",
      statusCode: 503,
    });

    await Promise.all([p1, p2]);
    assert.equal(renderer.getStats().peakActive, 1);
    assert.equal(renderer.getStats().active, 0);
    assert.equal(renderer.getStats().queued, 0);
  });

  it("generates real selectable A4 PDFs for both modern and classic templates", async () => {
    for (const template of ["modern", "classic"]) {
      const pdfBuf = await pdfRenderer.renderResumePdf(SYNTHETIC_RESUME_CONTENT, template);
      assert.ok(Buffer.isBuffer(pdfBuf));
      assert.ok(pdfBuf.length > 5000);
      assert.equal(pdfBuf.subarray(0, 5).toString("ascii"), "%PDF-");

      const parser = new PDFParse({ data: new Uint8Array(pdfBuf) });
      try {
        const extracted = await parser.getText();
        assert.ok(extracted.text.includes("JORDAN SAMPLE") || extracted.text.includes("Jordan Sample"));
        assert.ok(extracted.text.includes("TaskFlow Tracker"));
        assert.ok(extracted.text.includes("MongoDB"));
      } finally {
        await parser.destroy();
      }
    }
  });
});

describe("Live MongoDB tailored resume API, ownership, edit & PDF download", {
  skip: !env.MONGO_URI || !env.JWT_SECRET || env.JWT_SECRET.length < 32,
}, () => {
  const app = createApp();
  const runId = crypto.randomBytes(4).toString("hex");
  const userA = {
    username: `res_${runId}_a`,
    email: `synthetic_p5_${runId}_a@example.test`,
    password: `Str0ng!Pass_${runId}`,
  };
  const userB = {
    username: `res_${runId}_b`,
    email: `synthetic_p5_${runId}_b@example.test`,
    password: `Str0ng!Pass_${runId}`,
  };
  let cookieA = "";
  let cookieB = "";
  let userIdA;
  let reportIdA;

  function extractCookie(headers) {
    const raw = (headers["set-cookie"] || []).find((c) => c.startsWith(`${AUTH_COOKIE_NAME}=`));
    return raw ? raw.split(";")[0] : "";
  }

  before(async () => {
    const conn = await connectToDatabase(env.MONGO_URI);
    assert.equal(conn.connected, true);
    await Promise.all([User.init(), InterviewReport.init(), TailoredResume.init()]);

    const regA = await request(app).post("/api/auth/register").send(userA);
    assert.equal(regA.status, 201);
    cookieA = extractCookie(regA.headers);
    userIdA = regA.body.user.id;

    const regB = await request(app).post("/api/auth/register").send(userB);
    assert.equal(regB.status, 201);
    cookieB = extractCookie(regB.headers);

    const report = await InterviewReport.create({
      user: userIdA,
      title: "Junior MERN Developer Report",
      targetRole: "Junior MERN Developer",
      company: "Synthetic Labs",
      jobDescription: "Seeking a Junior MERN Developer with React, Node.js, Express, and MongoDB.",
      resumeText:
        "Synthetic Candidate. B.Tech Computer Science 2022-2026 at Example Institute of Technology. Skills: JavaScript, React, Node.js, Express, MongoDB. Project: TaskFlow Tracker built with React, Express, MongoDB.",
      matchScore: 80,
    });
    reportIdA = String(report._id);
  });

  after(async () => {
    try {
      const users = await User.find({ email: { $in: [userA.email, userB.email] } }).select("_id");
      const ids = users.map((u) => u._id);
      if (ids.length) {
        await TailoredResume.deleteMany({ user: { $in: ids } });
        await InterviewReport.deleteMany({ user: { $in: ids } });
        await User.deleteMany({ _id: { $in: ids } });
      }
    } finally {
      await disconnectFromDatabase();
    }
  });

  it("rejects unauthenticated and invalid reportId requests cleanly", async () => {
    const noAuth = await request(app).get(`/api/interviews/${reportIdA}/resume`);
    assert.equal(noAuth.status, 401);

    const badId = await request(app)
      .get("/api/interviews/not-an-id/resume")
      .set("Cookie", cookieA);
    assert.equal(badId.status, 400);
  });

  it("supports edit, preview, ownership isolation, cascade delete & repeated PDF download without Gemini", async () => {
    await TailoredResume.create({
      user: userIdA,
      report: reportIdA,
      template: "modern",
      aiModel: "mock-test",
      content: SYNTHETIC_RESUME_CONTENT,
    });

    // User A retrieves saved resume
    const getRes = await request(app)
      .get(`/api/interviews/${reportIdA}/resume`)
      .set("Cookie", cookieA);
    assert.equal(getRes.status, 200);
    assert.equal(getRes.body.resume.content.contact.fullName, "Jordan Sample");

    // User B is denied access (404)
    const bGet = await request(app)
      .get(`/api/interviews/${reportIdA}/resume`)
      .set("Cookie", cookieB);
    const bPdf = await request(app)
      .post(`/api/interviews/${reportIdA}/resume/pdf`)
      .set("Cookie", cookieB)
      .send({});
    assert.equal(bGet.status, 404);
    assert.equal(bPdf.status, 404);

    // User A updates template & summary
    const updatedContent = {
      ...SYNTHETIC_RESUME_CONTENT,
      summary: "Updated synthetic summary highlighting Express 5 and MongoDB Atlas.",
    };
    const putRes = await request(app)
      .put(`/api/interviews/${reportIdA}/resume`)
      .set("Cookie", cookieA)
      .send({ template: "classic", content: updatedContent });
    assert.equal(putRes.status, 200);
    assert.equal(putRes.body.resume.template, "classic");

    // HTML preview matches saved content and sets strict CSP
    const previewRes = await request(app)
      .get(`/api/interviews/${reportIdA}/resume/preview?template=classic`)
      .set("Cookie", cookieA);
    assert.equal(previewRes.status, 200);
    assert.match(previewRes.headers["content-security-policy"], /default-src 'none'/);
    assert.ok(previewRes.text.includes("Updated synthetic summary"));

    // Download PDF twice without invoking Gemini
    const pdfRes = await request(app)
      .post(`/api/interviews/${reportIdA}/resume/pdf`)
      .set("Cookie", cookieA)
      .buffer(true)
      .parse((res, cb) => {
        const chunks = [];
        res.on("data", (chunk) => chunks.push(chunk));
        res.on("end", () => cb(null, Buffer.concat(chunks)));
      })
      .send({});
    assert.equal(pdfRes.status, 200);
    assert.match(pdfRes.headers["content-type"], /application\/pdf/);
    assert.match(pdfRes.headers["content-disposition"], /attachment; filename="PrepPilot-Resume-/);
    assert.equal(pdfRes.body.subarray(0, 5).toString("ascii"), "%PDF-");

    // Reusing POST /resume returns existing doc without calling Gemini
    const reuseRes = await request(app)
      .post(`/api/interviews/${reportIdA}/resume`)
      .set("Cookie", cookieA)
      .send({});
    assert.equal(reuseRes.status, 200);
    assert.equal(reuseRes.body.reused, true);

    // Deleting report cascades to TailoredResume
    const delRes = await request(app)
      .delete(`/api/interviews/${reportIdA}`)
      .set("Cookie", cookieA);
    assert.equal(delRes.status, 200);
    const orphanCount = await TailoredResume.countDocuments({ report: reportIdA });
    assert.equal(orphanCount, 0);
  });
});
