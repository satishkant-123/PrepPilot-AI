import { Router } from "express";
import {
  createInterview,
  deleteInterview,
  getInterviewById,
  listInterviews,
  updateInterviewTask,
} from "../controllers/interview.controller.js";
import {
  downloadResumePdf,
  generateResume,
  getResume,
  previewResume,
  updateResume,
} from "../controllers/resume.controller.js";
import { authenticate } from "../middleware/auth.middleware.js";
import { aiRateLimiter } from "../middleware/rateLimit.middleware.js";
import { uploadResumeMiddleware } from "../middleware/upload.middleware.js";
import {
  validateBody,
  validateParams,
  validateQuery,
} from "../middleware/validate.middleware.js";
import {
  createInterviewSchema,
  listInterviewsQuerySchema,
  reportIdParamSchema,
  updateTaskSchema,
} from "../validators/interview.validator.js";
import {
  exportPdfBodySchema,
  generateResumeBodySchema,
  previewQuerySchema,
  updateResumeBodySchema,
} from "../validators/resume.validator.js";

export function createInterviewRouter({ rateLimiter = aiRateLimiter } = {}) {
  const router = Router();

  router.use(authenticate);

  router.post(
    "/",
    rateLimiter,
    uploadResumeMiddleware,
    validateBody(createInterviewSchema),
    createInterview
  );

  router.get("/", validateQuery(listInterviewsQuerySchema), listInterviews);
  router.get("/:reportId", validateParams(reportIdParamSchema), getInterviewById);
  router.patch(
    "/:reportId/tasks",
    validateParams(reportIdParamSchema),
    validateBody(updateTaskSchema),
    updateInterviewTask
  );
  router.delete("/:reportId", validateParams(reportIdParamSchema), deleteInterview);

  // Tailored resume & Puppeteer PDF export (strictly scoped to owned report)
  router.post(
    "/:reportId/resume",
    rateLimiter,
    validateParams(reportIdParamSchema),
    validateBody(generateResumeBodySchema),
    generateResume
  );
  router.get("/:reportId/resume", validateParams(reportIdParamSchema), getResume);
  router.put(
    "/:reportId/resume",
    validateParams(reportIdParamSchema),
    validateBody(updateResumeBodySchema),
    updateResume
  );
  router.get(
    "/:reportId/resume/preview",
    validateParams(reportIdParamSchema),
    validateQuery(previewQuerySchema),
    previewResume
  );
  router.post(
    "/:reportId/resume/pdf",
    validateParams(reportIdParamSchema),
    validateBody(exportPdfBodySchema),
    downloadResumePdf
  );

  return router;
}

export const interviewRouter = createInterviewRouter();
