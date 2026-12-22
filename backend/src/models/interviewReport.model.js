import mongoose from "mongoose";

const technicalQuestionSchema = new mongoose.Schema(
  {
    question: { type: String, required: true, trim: true },
    intention: { type: String, required: true, trim: true },
    answer: { type: String, required: true, trim: true },
    difficulty: {
      type: String,
      enum: ["easy", "medium", "hard"],
      default: "medium",
    },
  },
  { _id: false }
);

const behavioralQuestionSchema = new mongoose.Schema(
  {
    question: { type: String, required: true, trim: true },
    intention: { type: String, default: "", trim: true },
    answer: { type: String, required: true, trim: true },
  },
  { _id: false }
);

const skillGapSchema = new mongoose.Schema(
  {
    skill: { type: String, required: true, trim: true },
    severity: {
      type: String,
      enum: ["low", "medium", "high"],
      required: true,
    },
    recommendation: { type: String, default: "", trim: true },
  },
  { _id: false }
);

const preparationDaySchema = new mongoose.Schema(
  {
    day: { type: Number, required: true, min: 1 },
    focus: { type: String, required: true, trim: true },
    tasks: {
      type: [String],
      default: [],
    },
  },
  { _id: false }
);

const interviewReportSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: [true, "Report title is required"],
      trim: true,
      maxlength: [140, "Title must be at most 140 characters"],
    },
    targetRole: {
      type: String,
      default: "",
      trim: true,
      maxlength: [140, "Target role must be at most 140 characters"],
    },
    company: {
      type: String,
      default: "",
      trim: true,
      maxlength: [120, "Company name must be at most 120 characters"],
    },
    jobDescription: {
      type: String,
      required: [true, "Job description is required"],
      maxlength: [15000, "Job description is too long"],
    },
    resumeText: {
      type: String,
      default: "",
      maxlength: [25000, "Extracted resume text exceeds storage limit"],
    },
    resumeFileName: {
      type: String,
      default: "",
      trim: true,
      maxlength: [160, "Resume file name is too long"],
    },
    selfDescription: {
      type: String,
      default: "",
      maxlength: [5000, "Self-description is too long"],
    },
    matchScore: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
    },
    matchScoreExplanation: {
      type: String,
      default: "",
      trim: true,
    },
    isAiEstimate: {
      type: Boolean,
      default: true,
    },
    aiModel: {
      type: String,
      default: "",
      trim: true,
    },
    summary: {
      type: String,
      default: "",
      trim: true,
    },
    strengths: {
      type: [String],
      default: [],
    },
    matchedSkills: {
      type: [String],
      default: [],
    },
    missingSkills: {
      type: [String],
      default: [],
    },
    skillGaps: {
      type: [skillGapSchema],
      default: [],
    },
    technicalQuestions: {
      type: [technicalQuestionSchema],
      default: [],
    },
    behavioralQuestions: {
      type: [behavioralQuestionSchema],
      default: [],
    },
    preparationPlan: {
      type: [preparationDaySchema],
      default: [],
    },
    resumeRecommendations: {
      type: [String],
      default: [],
    },
    completedTasks: {
      type: [String],
      default: [],
    },
    idempotencyKey: {
      type: String,
      default: "",
      trim: true,
      maxlength: [100, "Idempotency key is too long"],
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
  }
);

// Fast lookup for a user's report history ordered newest-first
interviewReportSchema.index({ user: 1, createdAt: -1 });

// Prevents accidental duplicate reports per user when the same idempotencyKey is submitted
interviewReportSchema.index(
  { user: 1, idempotencyKey: 1 },
  {
    unique: true,
    partialFilterExpression: { idempotencyKey: { $gt: "" } },
  }
);

export const InterviewReport = mongoose.model("InterviewReport", interviewReportSchema);
