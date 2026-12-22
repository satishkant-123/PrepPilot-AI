import { z } from "zod";

export const resumeTemplateSchema = z.enum(["modern", "classic"]);

const optionalUrlSchema = z
  .string()
  .trim()
  .max(240)
  .refine(
    (val) => !val || /^https?:\/\/.+/i.test(val),
    "URL must start with http:// or https://"
  )
  .optional()
  .default("");

export const contactDetailsSchema = z.object({
  fullName: z.string().trim().max(120).optional().default(""),
  email: z.string().trim().max(160).optional().default(""),
  phone: z.string().trim().max(40).optional().default(""),
  location: z.string().trim().max(120).optional().default(""),
  linkedin: optionalUrlSchema,
  github: optionalUrlSchema,
  portfolio: optionalUrlSchema,
});

const skillGroupSchema = z.object({
  category: z.string().trim().min(1).max(80),
  items: z.array(z.string().trim().min(1).max(80)).max(30).default([]),
});

const educationItemSchema = z.object({
  institution: z.string().trim().min(1).max(160),
  degree: z.string().trim().max(160).optional().default(""),
  field: z.string().trim().max(120).optional().default(""),
  period: z.string().trim().max(60).optional().default(""),
  details: z.string().trim().max(300).optional().default(""),
});

const workExperienceItemSchema = z.object({
  company: z.string().trim().min(1).max(160),
  role: z.string().trim().min(1).max(160),
  location: z.string().trim().max(120).optional().default(""),
  period: z.string().trim().max(60).optional().default(""),
  highlights: z.array(z.string().trim().min(1).max(400)).max(12).default([]),
});

const projectItemSchema = z.object({
  name: z.string().trim().min(1).max(160),
  techStack: z.array(z.string().trim().min(1).max(60)).max(20).default([]),
  link: optionalUrlSchema,
  highlights: z.array(z.string().trim().min(1).max(400)).max(10).default([]),
});

const certificationItemSchema = z.object({
  name: z.string().trim().min(1).max(160),
  issuer: z.string().trim().max(120).optional().default(""),
  year: z.string().trim().max(30).optional().default(""),
});

/**
 * Schema for AI-generated tailored resume sections.
 * Deliberately excludes `contact` so PII is kept local and never requested from Gemini.
 */
export const aiGeneratedResumeContentSchema = z.object({
  summary: z.string().trim().min(10).max(1200),
  technicalSkills: z.array(skillGroupSchema).max(12).default([]),
  education: z.array(educationItemSchema).max(8).default([]),
  workExperience: z.array(workExperienceItemSchema).max(12).default([]),
  projects: z.array(projectItemSchema).max(10).default([]),
  certifications: z.array(certificationItemSchema).max(12).default([]),
  achievements: z.array(z.string().trim().min(2).max(300)).max(12).default([]),
});

/**
 * Full editable resume content schema including locally managed contact details.
 */
export const tailoredResumeContentSchema = aiGeneratedResumeContentSchema.extend({
  contact: contactDetailsSchema.default({}),
});

export const generateResumeBodySchema = z.object({
  template: resumeTemplateSchema.optional().default("modern"),
  contact: contactDetailsSchema.optional(),
  forceRegenerate: z.boolean().optional().default(false),
});

export const updateResumeBodySchema = z.object({
  template: resumeTemplateSchema.optional(),
  content: tailoredResumeContentSchema,
});

export const exportPdfBodySchema = z.object({
  template: resumeTemplateSchema.optional(),
});

export const previewQuerySchema = z.object({
  template: resumeTemplateSchema.optional(),
});
