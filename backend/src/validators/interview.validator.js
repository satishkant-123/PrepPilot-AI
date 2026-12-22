import { z } from "zod";

export const OBJECT_ID_REGEX = /^[a-fA-F0-9]{24}$/;

export const objectIdSchema = z
  .string({ error: "Identifier is required." })
  .trim()
  .regex(OBJECT_ID_REGEX, "Invalid report identifier format.");

export const createInterviewSchema = z.object({
  title: z
    .string()
    .trim()
    .max(120, "Target role/title must be at most 120 characters.")
    .optional()
    .default(""),
  company: z
    .string()
    .trim()
    .max(120, "Company name must be at most 120 characters.")
    .optional()
    .default(""),
  jobDescription: z
    .string({ error: "Job description is required." })
    .trim()
    .min(30, "Job description must be at least 30 characters.")
    .max(15000, "Job description must be at most 15,000 characters."),
  selfDescription: z
    .string()
    .trim()
    .max(5000, "Self-description must be at most 5,000 characters.")
    .optional()
    .default(""),
  idempotencyKey: z
    .string()
    .trim()
    .max(100, "Idempotency key is too long.")
    .regex(/^[a-zA-Z0-9_-]*$/, "Invalid idempotency key format.")
    .optional()
    .default(""),
});

export const reportIdParamSchema = z.object({
  reportId: objectIdSchema,
});

export const listInterviewsQuerySchema = z.object({
  search: z.string().trim().max(120).optional().default(""),
  minScore: z.coerce.number().min(0).max(100).optional(),
  maxScore: z.coerce.number().min(0).max(100).optional(),
  sortBy: z.enum(["newest", "oldest", "score_desc", "score_asc"]).optional().default("newest"),
  page: z.coerce.number().int().min(1).max(1000).optional().default(1),
  limit: z.coerce.number().int().min(1).max(50).optional().default(10),
});

export const updateTaskSchema = z.object({
  taskKey: z
    .string({ error: "taskKey is required." })
    .trim()
    .min(3)
    .max(40)
    .regex(/^day-\d+-task-\d+$/, "Invalid task key format."),
  completed: z.boolean({ error: "completed must be a boolean." }),
});

/**
 * Zod v4 schema enforcing the exact structured JSON contract returned by Gemini.
 */
export const aiReportOutputSchema = z.object({
  title: z.string().trim().min(3).max(140),
  targetRole: z.string().trim().min(2).max(140),
  matchScore: z.number().int().min(0).max(100),
  matchScoreExplanation: z.string().trim().min(10).max(1000),
  summary: z.string().trim().min(10).max(1200),
  strengths: z.array(z.string().trim().min(2).max(240)).min(1).max(10),
  matchedSkills: z.array(z.string().trim().min(1).max(100)).max(25),
  missingSkills: z.array(z.string().trim().min(1).max(100)).max(25),
  skillGaps: z
    .array(
      z.object({
        skill: z.string().trim().min(1).max(120),
        severity: z.enum(["low", "medium", "high"]),
        recommendation: z.string().trim().min(3).max(400),
      })
    )
    .max(15),
  technicalQuestions: z
    .array(
      z.object({
        question: z.string().trim().min(5).max(500),
        intention: z.string().trim().min(5).max(400),
        answer: z.string().trim().min(10).max(2000),
        difficulty: z.enum(["easy", "medium", "hard"]),
      })
    )
    .min(3)
    .max(12),
  behavioralQuestions: z
    .array(
      z.object({
        question: z.string().trim().min(5).max(500),
        intention: z.string().trim().min(5).max(400),
        answer: z.string().trim().min(10).max(2000),
      })
    )
    .min(2)
    .max(10),
  preparationPlan: z
    .array(
      z.object({
        day: z.number().int().min(1).max(30),
        focus: z.string().trim().min(2).max(160),
        tasks: z.array(z.string().trim().min(3).max(300)).min(1).max(8),
      })
    )
    .min(3)
    .max(14),
  resumeRecommendations: z.array(z.string().trim().min(5).max(350)).min(1).max(10),
});
