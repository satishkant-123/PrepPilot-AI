import mongoose from "mongoose";

const contactSchema = new mongoose.Schema(
  {
    fullName: { type: String, default: "", trim: true, maxlength: 120 },
    email: { type: String, default: "", trim: true, maxlength: 160 },
    phone: { type: String, default: "", trim: true, maxlength: 40 },
    location: { type: String, default: "", trim: true, maxlength: 120 },
    linkedin: { type: String, default: "", trim: true, maxlength: 240 },
    github: { type: String, default: "", trim: true, maxlength: 240 },
    portfolio: { type: String, default: "", trim: true, maxlength: 240 },
  },
  { _id: false }
);

const skillGroupSchema = new mongoose.Schema(
  {
    category: { type: String, required: true, trim: true, maxlength: 80 },
    items: { type: [String], default: [] },
  },
  { _id: false }
);

const educationSchema = new mongoose.Schema(
  {
    institution: { type: String, required: true, trim: true, maxlength: 160 },
    degree: { type: String, default: "", trim: true, maxlength: 160 },
    field: { type: String, default: "", trim: true, maxlength: 120 },
    period: { type: String, default: "", trim: true, maxlength: 60 },
    details: { type: String, default: "", trim: true, maxlength: 300 },
  },
  { _id: false }
);

const workExperienceSchema = new mongoose.Schema(
  {
    company: { type: String, required: true, trim: true, maxlength: 160 },
    role: { type: String, required: true, trim: true, maxlength: 160 },
    location: { type: String, default: "", trim: true, maxlength: 120 },
    period: { type: String, default: "", trim: true, maxlength: 60 },
    highlights: { type: [String], default: [] },
  },
  { _id: false }
);

const projectSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 160 },
    techStack: { type: [String], default: [] },
    link: { type: String, default: "", trim: true, maxlength: 240 },
    highlights: { type: [String], default: [] },
  },
  { _id: false }
);

const certificationSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 160 },
    issuer: { type: String, default: "", trim: true, maxlength: 120 },
    year: { type: String, default: "", trim: true, maxlength: 30 },
  },
  { _id: false }
);

const tailoredResumeSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    report: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "InterviewReport",
      required: true,
      index: true,
    },
    template: {
      type: String,
      enum: ["modern", "classic"],
      default: "modern",
    },
    aiModel: {
      type: String,
      default: "",
      trim: true,
    },
    content: {
      contact: { type: contactSchema, default: () => ({}) },
      summary: { type: String, default: "", trim: true, maxlength: 1200 },
      technicalSkills: { type: [skillGroupSchema], default: [] },
      education: { type: [educationSchema], default: [] },
      workExperience: { type: [workExperienceSchema], default: [] },
      projects: { type: [projectSchema], default: [] },
      certifications: { type: [certificationSchema], default: [] },
      achievements: { type: [String], default: [] },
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

tailoredResumeSchema.index({ user: 1, report: 1 }, { unique: true });

export const TailoredResume = mongoose.model("TailoredResume", tailoredResumeSchema);
