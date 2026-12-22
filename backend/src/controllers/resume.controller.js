import { InterviewReport } from "../models/interviewReport.model.js";
import { TailoredResume } from "../models/tailoredResume.model.js";
import { pdfRenderer, sanitizePdfFilename } from "../services/pdfGenerator.service.js";
import { generateTailoredResumeContent } from "../services/resumeAi.service.js";
import { renderResumeHtml } from "../services/resumeTemplate.js";
import { AppError } from "../utils/appError.js";

function emptyContact() {
  return {
    fullName: "",
    email: "",
    phone: "",
    location: "",
    linkedin: "",
    github: "",
    portfolio: "",
  };
}

async function loadOwnedReport(reportId, userId) {
  const report = await InterviewReport.findOne({ _id: reportId, user: userId });
  if (!report) {
    throw new AppError("Interview report not found.", 404, "REPORT_NOT_FOUND");
  }
  return report;
}

/**
 * POST /api/interviews/:reportId/resume
 * Generates and persists tailored resume JSON using Gemini (excluding personal contact info).
 * Returns the existing saved resume if present unless `forceRegenerate` is true.
 */
export async function generateResume(req, res) {
  const { reportId } = req.validatedParams;
  const { template, contact, forceRegenerate } = req.body;
  const userId = req.user._id;

  const report = await loadOwnedReport(reportId, userId);

  const existing = await TailoredResume.findOne({ user: userId, report: report._id });
  if (existing && !forceRegenerate) {
    return res.status(200).json({
      success: true,
      reused: true,
      resume: existing,
    });
  }

  const aiResult = await generateTailoredResumeContent({
    targetRole: report.targetRole || report.title,
    jobDescription: report.jobDescription,
    resumeText: report.resumeText,
    selfDescription: report.selfDescription,
  });

  // Contact details are inserted/preserved strictly locally (never sent to Gemini)
  const mergedContact = {
    ...emptyContact(),
    ...(existing?.content?.contact?.toObject?.() ?? existing?.content?.contact ?? {}),
    ...(contact ?? {}),
  };

  const saved = await TailoredResume.findOneAndUpdate(
    { user: userId, report: report._id },
    {
      $set: {
        template: template || existing?.template || "modern",
        aiModel: aiResult.model,
        content: {
          ...aiResult.content,
          contact: mergedContact,
        },
      },
      $setOnInsert: {
        user: userId,
        report: report._id,
      },
    },
    {
      upsert: true,
      returnDocument: "after",
      runValidators: true,
    }
  );

  return res.status(existing ? 200 : 201).json({
    success: true,
    reused: false,
    resume: saved,
  });
}

/**
 * GET /api/interviews/:reportId/resume
 * Retrieves the saved tailored resume for an owned interview report.
 */
export async function getResume(req, res, next) {
  const { reportId } = req.validatedParams;
  const userId = req.user._id;

  await loadOwnedReport(reportId, userId);

  const resume = await TailoredResume.findOne({ user: userId, report: reportId });
  if (!resume) {
    return next(
      new AppError(
        "Tailored resume has not been generated for this report yet.",
        404,
        "RESUME_NOT_FOUND"
      )
    );
  }

  return res.status(200).json({
    success: true,
    resume,
  });
}

/**
 * PUT /api/interviews/:reportId/resume
 * Updates candidate-edited sections and selected template (modern | classic).
 */
export async function updateResume(req, res, next) {
  const { reportId } = req.validatedParams;
  const { template, content } = req.body;
  const userId = req.user._id;

  await loadOwnedReport(reportId, userId);

  const updateFields = { content };
  if (template) {
    updateFields.template = template;
  }

  const updated = await TailoredResume.findOneAndUpdate(
    { user: userId, report: reportId },
    { $set: updateFields },
    { returnDocument: "after", runValidators: true }
  );

  if (!updated) {
    return next(
      new AppError(
        "Tailored resume not found. Generate a resume first before editing.",
        404,
        "RESUME_NOT_FOUND"
      )
    );
  }

  return res.status(200).json({
    success: true,
    resume: updated,
  });
}

/**
 * GET /api/interviews/:reportId/resume/preview
 * Returns the exact trusted, escaped HTML used for PDF rendering with strict CSP headers.
 */
export async function previewResume(req, res, next) {
  const { reportId } = req.validatedParams;
  const userId = req.user._id;

  await loadOwnedReport(reportId, userId);

  const resume = await TailoredResume.findOne({ user: userId, report: reportId });
  if (!resume) {
    return next(new AppError("Tailored resume not found.", 404, "RESUME_NOT_FOUND"));
  }

  const template = req.validatedQuery?.template || resume.template || "modern";
  const html = renderResumeHtml(resume.content, template);

  res.setHeader("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline';");
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  return res.status(200).send(html);
}

/**
 * POST /api/interviews/:reportId/resume/pdf
 * Exports the saved tailored resume to an A4 PDF via Puppeteer WITHOUT calling Gemini again.
 */
export async function downloadResumePdf(req, res, next) {
  const { reportId } = req.validatedParams;
  const userId = req.user._id;

  const report = await loadOwnedReport(reportId, userId);

  const resume = await TailoredResume.findOne({ user: userId, report: report._id });
  if (!resume) {
    return next(
      new AppError(
        "Generate a tailored resume before downloading the PDF.",
        404,
        "RESUME_NOT_FOUND"
      )
    );
  }

  const template = req.body?.template || resume.template || "modern";
  const pdfBuffer = await pdfRenderer.renderResumePdf(resume.content, template);

  const nameHint =
    resume.content?.contact?.fullName || report.targetRole || report.title || "Tailored";
  const filename = sanitizePdfFilename(nameHint);

  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
  res.setHeader("Content-Length", String(pdfBuffer.length));
  res.setHeader("Cache-Control", "no-store");
  return res.status(200).send(pdfBuffer);
}
