import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { env } from "../src/config/env.js";
import { buildReportJsonSchema, generateInterviewReport } from "../src/services/ai.service.js";
import {
  hasValidPdfMagicBytes,
  parseResumePdf,
  redactContactPii,
  sanitizeFileName,
} from "../src/services/pdfParser.service.js";

/**
 * Builds a minimal, structurally valid single-page PDF Buffer containing optional text.
 * Used for deterministic synthetic testing without committing binary fixtures.
 */
function buildSyntheticPdfBuffer(text = "") {
  const escapedText = text.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
  const contentStream = text
    ? `BT\n/F1 12 Tf\n72 720 Td\n(${escapedText}) Tj\nET\n`
    : "q\n1 0 0 1 0 0 cm\nQ\n";

  const objects = [
    "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
    "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
    "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n",
    `4 0 obj\n<< /Length ${Buffer.byteLength(contentStream, "ascii")} >>\nstream\n${contentStream}endstream\nendobj\n`,
    "5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
  ];

  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, "ascii"));
    pdf += obj;
  }

  const xrefOffset = Buffer.byteLength(pdf, "ascii");
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += "0000000000 65535 f \n";
  for (let i = 1; i < offsets.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  return Buffer.from(pdf, "ascii");
}

const VALID_MOCK_REPORT = {
  title: "Backend Engineer Prep Report",
  targetRole: "Backend Engineer",
  matchScore: 78,
  matchScoreExplanation: "Strong Node.js and MongoDB alignment with minor gaps in Docker.",
  summary: "Candidate demonstrates solid backend API fundamentals and JavaScript fluency.",
  strengths: ["REST API design", "MongoDB schema modeling", "Express middleware patterns"],
  matchedSkills: ["Node.js", "Express", "MongoDB", "JavaScript"],
  missingSkills: ["Docker", "Kubernetes"],
  skillGaps: [
    {
      skill: "Docker",
      severity: "medium",
      recommendation: "Containerize an Express app with a multi-stage Dockerfile.",
    },
  ],
  technicalQuestions: [
    {
      question: "How does the Node.js event loop prioritize microtasks?",
      intention: "Check asynchronous runtime understanding.",
      answer: "process.nextTick and Promise microtasks drain before moving to the next timer/IO phase.",
      difficulty: "medium",
    },
    {
      question: "How do MongoDB compound indexes optimize queries?",
      intention: "Verify database performance knowledge.",
      answer: "Follow the ESR rule: equality fields first, then sort, then range conditions.",
      difficulty: "medium",
    },
    {
      question: "How would you handle error propagation in Express 5?",
      intention: "Assess framework mastery.",
      answer: "Express 5 automatically forwards rejected promises from async handlers to error middleware.",
      difficulty: "easy",
    },
  ],
  behavioralQuestions: [
    {
      question: "Describe a difficult bug you debugged under pressure.",
      intention: "Evaluate systematic troubleshooting.",
      answer: "Use STAR: explain the symptom, how you isolated root cause, the fix, and the preventive test.",
    },
    {
      question: "Tell me about a time you received critical feedback.",
      intention: "Assess coachability and growth mindset.",
      answer: "Share what feedback was given, how you acted on it, and how it improved subsequent work.",
    },
  ],
  preparationPlan: [
    { day: 1, focus: "Core Node.js", tasks: ["Review event loop phases", "Practice async error handling"] },
    { day: 2, focus: "MongoDB & APIs", tasks: ["Study indexing and aggregation", "Review REST status codes"] },
    { day: 3, focus: "Docker Basics", tasks: ["Write a Dockerfile for a Node API", "Practice mock interview Qs"] },
  ],
  resumeRecommendations: [
    "Quantify API latency or throughput improvements on backend projects.",
    "Highlight automated test coverage and validation tools used.",
  ],
};

describe("PDF parsing & privacy utilities (pdf-parse v2)", () => {
  it("extracts and normalizes text from a valid synthetic PDF", async () => {
    const buffer = buildSyntheticPdfBuffer(
      "Synthetic Candidate Resume. Skills: React, Node.js, Express, MongoDB, Git, REST APIs."
    );
    assert.equal(hasValidPdfMagicBytes(buffer), true);
    const result = await parseResumePdf(buffer);
    assert.ok(result.text.includes("Synthetic Candidate Resume"));
    assert.ok(result.text.includes("MongoDB"));
    assert.equal(result.pageCount, 1);
  });

  it("rejects empty buffer with 400 EMPTY_PDF", async () => {
    await assert.rejects(() => parseResumePdf(Buffer.alloc(0)), { code: "EMPTY_PDF", statusCode: 400 });
  });

  it("rejects invalid magic bytes with 400 INVALID_PDF_MAGIC_BYTES", async () => {
    await assert.rejects(() => parseResumePdf(Buffer.from("plain text fake pdf")), {
      code: "INVALID_PDF_MAGIC_BYTES",
      statusCode: 400,
    });
  });

  it("rejects corrupted PDF buffer with 400 CORRUPTED_PDF", async () => {
    await assert.rejects(() => parseResumePdf(Buffer.from("%PDF-1.4\n%%CORRUPT_BINARY_DATA")), {
      code: "CORRUPTED_PDF",
      statusCode: 400,
    });
  });

  it("rejects image-only / blank text PDF with SCANNED_PDF_UNSUPPORTED mentioning OCR", async () => {
    const blankPdf = buildSyntheticPdfBuffer("");
    await assert.rejects(
      () => parseResumePdf(blankPdf),
      (err) => err.code === "SCANNED_PDF_UNSUPPORTED" && /OCR/i.test(err.message)
    );
  });

  it("redacts emails and phone numbers before external AI processing", () => {
    const redacted = redactContactPii("Contact: alice.dev@example.com or +1 (555) 234-5678.");
    assert.equal(redacted.includes("alice.dev@example.com"), false);
    assert.equal(redacted.includes("555"), false);
    assert.ok(redacted.includes("[REDACTED_EMAIL]"));
    assert.ok(redacted.includes("[REDACTED_PHONE]"));
  });

  it("sanitizes uploaded resume filenames safely", () => {
    assert.equal(sanitizeFileName("../../etc/my resume (final).pdf"), "my_resume__final_.pdf");
  });
});

describe("Gemini AI service & Zod v4 schema handling", () => {
  it("strips heavy JSON Schema constraint keywords while keeping enums and required", () => {
    const schema = buildReportJsonSchema();
    assert.equal(schema.$schema, undefined);
    assert.equal(schema.additionalProperties, undefined);
    assert.equal(schema.properties.matchScore.minimum, undefined);
    assert.equal(schema.properties.matchScore.maximum, undefined);
    assert.deepEqual(schema.properties.skillGaps.items.properties.severity.enum, [
      "low",
      "medium",
      "high",
    ]);
  });

  it("validates well-formed AI response with Zod v4", async () => {
    const mockClient = {
      models: {
        generateContent: async () => ({ text: JSON.stringify(VALID_MOCK_REPORT) }),
      },
    };
    const result = await generateInterviewReport(
      {
        title: "Backend Engineer",
        company: "Acme",
        jobDescription: "Seeking Node.js and MongoDB backend engineer with Docker skills.",
        resumeText: "Built REST APIs using Node.js, Express, and MongoDB.",
        selfDescription: "",
      },
      { client: mockClient, model: "mock-model" }
    );
    assert.equal(result.model, "mock-model");
    assert.equal(result.report.matchScore, 78);
  });

  it("rejects incomplete/invalid AI JSON with 502 AI_INVALID_RESPONSE", async () => {
    const mockClient = {
      models: {
        generateContent: async () => ({ text: JSON.stringify({ title: "Incomplete" }) }),
      },
    };
    await assert.rejects(
      () =>
        generateInterviewReport(
          { jobDescription: "Valid description with plenty of characters here." },
          { client: mockClient, maxRetries: 0 }
        ),
      { code: "AI_INVALID_RESPONSE", statusCode: 502 }
    );
  });

  it("rejects malformed non-JSON AI output with 502 AI_INVALID_RESPONSE", async () => {
    const mockClient = {
      models: {
        generateContent: async () => ({ text: "Sorry, not JSON!" }),
      },
    };
    await assert.rejects(
      () =>
        generateInterviewReport(
          { jobDescription: "Valid description with plenty of characters here." },
          { client: mockClient, maxRetries: 0 }
        ),
      { code: "AI_INVALID_RESPONSE", statusCode: 502 }
    );
  });

  it("maps Gemini 429 quota error to HTTP 429 AI_QUOTA_EXCEEDED", async () => {
    const mockClient = {
      models: {
        generateContent: async () => {
          const err = new Error("RESOURCE_EXHAUSTED: quota exceeded");
          err.status = 429;
          throw err;
        },
      },
    };
    await assert.rejects(
      () =>
        generateInterviewReport(
          { jobDescription: "Valid description with plenty of characters here." },
          { client: mockClient, maxRetries: 0 }
        ),
      { code: "AI_QUOTA_EXCEEDED", statusCode: 429 }
    );
  });

  it("maps AI request timeout to HTTP 504 AI_TIMEOUT and aborts underlying request signal", async () => {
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
        generateInterviewReport(
          { jobDescription: "Valid description with plenty of characters here." },
          { client: mockClient, timeoutMs: 40, maxRetries: 0 }
        ),
      { code: "AI_TIMEOUT", statusCode: 504 }
    );
    assert.ok(capturedSignal instanceof AbortSignal, "Expected AbortSignal to be passed to SDK");
    assert.equal(capturedSignal.aborted, true, "Expected AbortSignal to abort on timeout");
  });

  it("maps Gemini safety block/refusal to HTTP 422 AI_REFUSAL", async () => {
    const mockClient = {
      models: {
        generateContent: async () => ({ promptFeedback: { blockReason: "SAFETY" } }),
      },
    };
    await assert.rejects(
      () =>
        generateInterviewReport(
          { jobDescription: "Valid description with plenty of characters here." },
          { client: mockClient, maxRetries: 0 }
        ),
      { code: "AI_REFUSAL", statusCode: 422 }
    );
  });

  it(
    "LIVE: generates and validates a real report using configured GEMINI_MODEL",
    { skip: !env.GOOGLE_GENAI_API_KEY },
    async () => {
      const pdfBuf = buildSyntheticPdfBuffer(
        "Synthetic Candidate. Skills: JavaScript, React, Node.js, Express, MongoDB, Git. Built a MERN task tracker with REST APIs."
      );
      const parsedPdf = await parseResumePdf(pdfBuf);
      const result = await generateInterviewReport({
        title: "Junior MERN Developer",
        company: "Synthetic Labs",
        jobDescription:
          "Looking for a Junior MERN Developer with React, Node.js, Express, MongoDB, automated testing, and Docker basics.",
        resumeText: parsedPdf.text,
        selfDescription: "Final year BTech student focused on full-stack web apps.",
      });
      assert.equal(result.model, env.GEMINI_MODEL);
      assert.ok(result.report.matchScore >= 0 && result.report.matchScore <= 100);
      assert.ok(result.report.technicalQuestions.length >= 3);
      assert.ok(result.report.behavioralQuestions.length >= 2);
      assert.ok(result.report.preparationPlan.length >= 3);
    }
  );
});
