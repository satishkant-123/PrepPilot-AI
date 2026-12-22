import { AlertCircle, Info, Loader2 } from "lucide-react";
import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ResumeDropzone } from "../components/interview/ResumeDropzone";
import { createInterviewReport } from "../services/interview.service";
import { extractApiError } from "../utils/errors";

function createIdempotencyKey() {
  if (globalThis.crypto?.randomUUID) {
    return globalThis.crypto.randomUUID().replace(/-/g, "");
  }
  return `req_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export function NewAnalysisPage() {
  const navigate = useNavigate();
  const idempotencyKeyRef = useRef(createIdempotencyKey());

  const [title, setTitle] = useState("");
  const [company, setCompany] = useState("");
  const [jobDescription, setJobDescription] = useState("");
  const [selfDescription, setSelfDescription] = useState("");
  const [resumeFile, setResumeFile] = useState(null);
  const [fileError, setFileError] = useState("");
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    if (submitting) return;
    setFormError("");

    const trimmedJd = jobDescription.trim();
    const trimmedSelf = selfDescription.trim();

    if (trimmedJd.length < 30) {
      setFormError("Please enter a job description of at least 30 characters.");
      return;
    }
    if (!resumeFile && !trimmedSelf) {
      setFormError("Upload a PDF resume or enter a brief candidate self-description.");
      return;
    }
    if (fileError) {
      setFormError(fileError);
      return;
    }

    const formData = new FormData();
    formData.append("title", title.trim());
    formData.append("company", company.trim());
    formData.append("jobDescription", trimmedJd);
    formData.append("selfDescription", trimmedSelf);
    formData.append("idempotencyKey", idempotencyKeyRef.current);
    if (resumeFile) formData.append("resume", resumeFile);

    setSubmitting(true);
    try {
      const data = await createInterviewReport(formData);
      idempotencyKeyRef.current = createIdempotencyKey();
      navigate(`/reports/${data.report._id}`, { replace: true });
    } catch (err) {
      setFormError(
        extractApiError(err, "Unable to generate interview report. Please try again.").message
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--pp-ink)]">New Analysis</h1>
        <p className="text-sm text-[var(--pp-muted)]">
          Compare your resume or background against a job description to generate a structured
          preparation report.
        </p>
      </div>

      <div className="pp-badge-info flex items-start gap-2.5 rounded-lg px-4 py-3 text-xs leading-relaxed">
        <Info className="h-4 w-4 mt-0.5 shrink-0" aria-hidden="true" />
        <p className="text-[var(--pp-ink)]">
          <strong>Privacy &amp; data storage notice:</strong> The raw PDF binary is processed in
          memory and not saved. However, <strong>extracted resume text, job descriptions, and
          generated reports are stored in MongoDB</strong> under your account so you can access
          history and build tailored resumes. Automated email/phone redaction is{" "}
          <strong>best-effort and limited</strong> — names, links, addresses, or other personal
          information inside uploaded text may still be sent to Google Gemini. Please avoid
          uploading confidential or sensitive documents.
        </p>
      </div>

      {formError && (
        <div role="alert" className="pp-badge-danger flex items-start gap-2.5 rounded-lg px-4 py-3 text-sm">
          <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" aria-hidden="true" />
          <span>{formError}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="pp-card p-5 sm:p-7 space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label htmlFor="target-role" className="block text-sm font-medium text-[var(--pp-ink)]">
              Target Role <span className="font-normal text-[var(--pp-muted)]">(optional)</span>
            </label>
            <input
              id="target-role"
              type="text"
              maxLength={120}
              disabled={submitting}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Junior Full-Stack Developer"
              className="pp-input"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="company" className="block text-sm font-medium text-[var(--pp-ink)]">
              Company <span className="font-normal text-[var(--pp-muted)]">(optional)</span>
            </label>
            <input
              id="company"
              type="text"
              maxLength={120}
              disabled={submitting}
              value={company}
              onChange={(e) => setCompany(e.target.value)}
              placeholder="e.g., Northstar Systems"
              className="pp-input"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="job-description" className="block text-sm font-medium text-[var(--pp-ink)]">
            Job Description <span className="text-[var(--pp-danger-text)]">*</span>
          </label>
          <textarea
            id="job-description"
            required
            rows={7}
            maxLength={15000}
            disabled={submitting}
            value={jobDescription}
            onChange={(e) => setJobDescription(e.target.value)}
            placeholder="Paste the job requirements, responsibilities, and preferred technologies..."
            className="pp-input resize-y"
          />
          <p className="text-right text-xs text-[var(--pp-muted)] tabular-nums">
            {jobDescription.length.toLocaleString()} / 15,000
          </p>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="resume-upload" className="block text-sm font-medium text-[var(--pp-ink)]">
            Resume PDF
          </label>
          <ResumeDropzone
            file={resumeFile}
            onFileChange={setResumeFile}
            error={fileError}
            onError={setFileError}
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="self-description" className="block text-sm font-medium text-[var(--pp-ink)]">
            Candidate Background{" "}
            <span className="font-normal text-[var(--pp-muted)]">
              (required if no PDF is uploaded)
            </span>
          </label>
          <textarea
            id="self-description"
            rows={4}
            maxLength={5000}
            disabled={submitting}
            value={selfDescription}
            onChange={(e) => setSelfDescription(e.target.value)}
            placeholder="Summarize your core skills, coursework, projects, or experience..."
            className="pp-input resize-y"
          />
          <p className="text-right text-xs text-[var(--pp-muted)] tabular-nums">
            {selfDescription.length.toLocaleString()} / 5,000
          </p>
        </div>

        <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3 border-t border-[var(--pp-border)] pt-4">
          <p className="text-xs text-[var(--pp-muted)]">
            Match scores are AI-generated estimates based on supplied inputs.
          </p>
          <button type="submit" disabled={submitting} className="pp-btn-primary">
            {submitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            {submitting ? "Generating report..." : "Generate Report"}
          </button>
        </div>
      </form>
    </div>
  );
}
