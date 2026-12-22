import { InterviewReport } from "../models/interviewReport.model.js";
import { TailoredResume } from "../models/tailoredResume.model.js";
import { generateInterviewReport } from "../services/ai.service.js";
import { parseResumePdf, sanitizeFileName } from "../services/pdfParser.service.js";
import { AppError } from "../utils/appError.js";

function escapeRegex(input) {
  return String(input).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function buildValidTaskKeySet(preparationPlan = []) {
  const keys = new Set();
  for (const dayItem of preparationPlan) {
    const tasks = Array.isArray(dayItem.tasks) ? dayItem.tasks : [];
    for (let idx = 0; idx < tasks.length; idx += 1) {
      keys.add(`day-${dayItem.day}-task-${idx}`);
    }
  }
  return keys;
}

/**
 * POST /api/interviews
 * Parses optional resume PDF in memory, validates input, invokes Gemini AI,
 * validates structured response, and saves the report only after AI validation succeeds.
 */
export async function createInterview(req, res, next) {
  const { title, company, jobDescription, selfDescription, idempotencyKey } = req.body;
  const userId = req.user._id;

  // Prevent accidental duplicate reports from double-clicks / retries
  if (idempotencyKey) {
    const existing = await InterviewReport.findOne({ user: userId, idempotencyKey });
    if (existing) {
      return res.status(200).json({
        success: true,
        duplicate: true,
        report: existing,
      });
    }
  }

  let resumeText = "";
  let resumeFileName = "";

  if (req.file) {
    const parsedPdf = await parseResumePdf(req.file.buffer);
    resumeText = parsedPdf.text;
    resumeFileName = sanitizeFileName(req.file.originalname);
  }

  if (!resumeText && !selfDescription) {
    return next(
      new AppError(
        "Please upload a text-based PDF resume or provide a candidate self-description.",
        400,
        "MISSING_CANDIDATE_CONTEXT"
      )
    );
  }

  const aiResult = await generateInterviewReport({
    title,
    company,
    jobDescription,
    resumeText,
    selfDescription,
  });

  const generated = aiResult.report;

  try {
    const savedReport = await InterviewReport.create({
      user: userId,
      title: generated.title,
      targetRole: title || generated.targetRole,
      company: company || "",
      jobDescription,
      resumeText,
      resumeFileName,
      selfDescription,
      matchScore: generated.matchScore,
      matchScoreExplanation: generated.matchScoreExplanation,
      isAiEstimate: true,
      aiModel: aiResult.model,
      summary: generated.summary,
      strengths: generated.strengths,
      matchedSkills: generated.matchedSkills,
      missingSkills: generated.missingSkills,
      skillGaps: generated.skillGaps,
      technicalQuestions: generated.technicalQuestions,
      behavioralQuestions: generated.behavioralQuestions,
      preparationPlan: generated.preparationPlan,
      resumeRecommendations: generated.resumeRecommendations,
      completedTasks: [],
      idempotencyKey: idempotencyKey || "",
    });

    return res.status(201).json({
      success: true,
      report: savedReport,
    });
  } catch (error) {
    // Handle concurrent duplicate submission race on partial unique index
    if (error?.code === 11000 && idempotencyKey) {
      const existing = await InterviewReport.findOne({ user: userId, idempotencyKey });
      if (existing) {
        return res.status(200).json({
          success: true,
          duplicate: true,
          report: existing,
        });
      }
    }
    throw error;
  }
}

/**
 * GET /api/interviews
 * Lists the authenticated user's reports with search, score filters, sorting, pagination,
 * and aggregate stats derived strictly from actual MongoDB records.
 */
export async function listInterviews(req, res) {
  const userId = req.user._id;
  const { search, minScore, maxScore, sortBy, page, limit } = req.validatedQuery;

  const filter = { user: userId };

  if (search) {
    const safeRegex = new RegExp(escapeRegex(search), "i");
    filter.$or = [{ title: safeRegex }, { targetRole: safeRegex }, { company: safeRegex }];
  }

  if (minScore !== undefined || maxScore !== undefined) {
    filter.matchScore = {};
    if (minScore !== undefined) filter.matchScore.$gte = minScore;
    if (maxScore !== undefined) filter.matchScore.$lte = maxScore;
  }

  const sortMap = {
    newest: { createdAt: -1 },
    oldest: { createdAt: 1 },
    score_desc: { matchScore: -1, createdAt: -1 },
    score_asc: { matchScore: 1, createdAt: -1 },
  };
  const sortOption = sortMap[sortBy] ?? sortMap.newest;
  const skip = (page - 1) * limit;

  const [reports, totalItems, statsAgg] = await Promise.all([
    InterviewReport.find(filter)
      .select("-resumeText -jobDescription -selfDescription")
      .sort(sortOption)
      .skip(skip)
      .limit(limit),
    InterviewReport.countDocuments(filter),
    InterviewReport.aggregate([
      { $match: { user: userId } },
      {
        $group: {
          _id: null,
          total: { $sum: 1 },
          avgScore: { $avg: "$matchScore" },
          topScore: { $max: "$matchScore" },
          highMatchCount: {
            $sum: { $cond: [{ $gte: ["$matchScore", 75] }, 1, 0] },
          },
        },
      },
    ]),
  ]);

  const rawStats = statsAgg[0];
  const stats = rawStats
    ? {
        total: rawStats.total,
        avgScore: Math.round(rawStats.avgScore),
        topScore: rawStats.topScore,
        highMatchCount: rawStats.highMatchCount,
      }
    : {
        total: 0,
        avgScore: 0,
        topScore: 0,
        highMatchCount: 0,
      };

  const totalPages = Math.max(1, Math.ceil(totalItems / limit));

  res.status(200).json({
    success: true,
    reports,
    stats,
    pagination: {
      page,
      limit,
      totalItems,
      totalPages,
      hasNext: page < totalPages,
      hasPrev: page > 1,
    },
  });
}

/**
 * GET /api/interviews/:reportId
 * Retrieves a single report owned strictly by the authenticated user.
 */
export async function getInterviewById(req, res, next) {
  const { reportId } = req.validatedParams;
  const report = await InterviewReport.findOne({ _id: reportId, user: req.user._id });

  if (!report) {
    return next(new AppError("Interview report not found.", 404, "REPORT_NOT_FOUND"));
  }

  return res.status(200).json({
    success: true,
    report,
  });
}

/**
 * PATCH /api/interviews/:reportId/tasks
 * Persists roadmap task checkbox completion for an owned report.
 */
export async function updateInterviewTask(req, res, next) {
  const { reportId } = req.validatedParams;
  const { taskKey, completed } = req.body;

  const existing = await InterviewReport.findOne({ _id: reportId, user: req.user._id }).select(
    "preparationPlan completedTasks"
  );

  if (!existing) {
    return next(new AppError("Interview report not found.", 404, "REPORT_NOT_FOUND"));
  }

  const validKeys = buildValidTaskKeySet(existing.preparationPlan);
  if (!validKeys.has(taskKey)) {
    return next(new AppError("Unknown roadmap task key.", 400, "INVALID_TASK_KEY"));
  }

  const updateOp = completed
    ? { $addToSet: { completedTasks: taskKey } }
    : { $pull: { completedTasks: taskKey } };

  const updated = await InterviewReport.findOneAndUpdate(
    { _id: reportId, user: req.user._id },
    updateOp,
    { returnDocument: "after", select: "completedTasks" }
  );

  return res.status(200).json({
    success: true,
    completedTasks: updated.completedTasks,
  });
}

/**
 * DELETE /api/interviews/:reportId
 * Deletes a single report owned strictly by the authenticated user.
 */
export async function deleteInterview(req, res, next) {
  const { reportId } = req.validatedParams;
  const deleted = await InterviewReport.findOneAndDelete({
    _id: reportId,
    user: req.user._id,
  });

  if (!deleted) {
    return next(new AppError("Interview report not found.", 404, "REPORT_NOT_FOUND"));
  }

  // Cascade delete any tailored resume linked to this report
  await TailoredResume.deleteMany({ user: req.user._id, report: deleted._id });

  return res.status(200).json({
    success: true,
    message: "Interview report deleted.",
  });
}
