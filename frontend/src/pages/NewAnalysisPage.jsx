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
        <h1 className="text-2xl font-semibold tracking-tight text-[#23384D]">New Analysis</h1>
        <p className="text-sm text-[#64748B]">
          Compare your resume or background against a job description to generate a structured
          preparation report.
        </p>
      </div>

      <div className="flex items-start gap-2.5 rounded-lg border border-[#CBDCEB] bg-[#E9F0F7] px-4 py-3 text-xs text-[#23384D] leading-relaxed">
        <Info className="h-4 w-4 mt-0.5 shrink-0 text-[#365D89]" aria-hidden="true" />
        <p>
          <strong>Data handling notice:</strong> PDF text is extracted in memory (never saved as a
          file). Common email addresses and phone numbers are redacted before analysis by Google
          Gemini. Avoid uploading confidential documents or unnecessary sensitive details.
        </p>
      </div>

      {formError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-lg border border-[#E9CACA] bg-[#FDF3F3] px-4 py-3 text-sm text-[#8E3C3C]"
        >
          <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" aria-hidden="true" />
          <span>{formError}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="pp-card p-5 sm:p-7 space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label htmlFor="target-role" className="block text-sm font-medium text-[#23384D]">
              Target Role <span className="font-normal text-[#64748B]">(optional)</span>
            </label>
            <input
              id="target-role"
              type="text"
              maxLength={120}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Junior Full-Stack Developer"
              className="pp-input"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="company" className="block text-sm font-medium text-[#23384D]">
              Company <span className="font-normal text-[#64748B]">(optional)</span>
            </label>
            <input
              id="company"
              type="text"
              maxLength={120}
              value={company}
              onChange={(e) => setCompany(e.target.value)}
              placeholder="e.g., Northstar Systems"
              className="pp-input"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="job-description" className="block text-sm font-medium text-[#23384D]">
            Job Description <span className="text-[#B91C1C]">*</span>
          </label>
          <textarea
            id="job-description"
            required
            rows={7}
            maxLength={15000}
            value={jobDescription}
            onChange={(e) => setJobDescription(e.target.value)}
            placeholder="Paste the job requirements, responsibilities, and preferred technologies..."
            className="pp-input resize-y"
          />
          <p className="text-right text-xs text-[#64748B] tabular-nums">
            {jobDescription.length.toLocaleString()} / 15,000
          </p>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="resume-upload" className="block text-sm font-medium text-[#23384D]">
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
          <label htmlFor="self-description" className="block text-sm font-medium text-[#23384D]">
            Candidate Background{" "}
            <span className="font-normal text-[#64748B]">(required if no PDF is uploaded)</span>
          </label>
          <textarea
            id="self-description"
            rows={4}
            maxLength={5000}
            value={selfDescription}
            onChange={(e) => setSelfDescription(e.target.value)}
            placeholder="Summarize your core skills, coursework, projects, or experience..."
            className="pp-input resize-y"
          />
          <p className="text-right text-xs text-[#64748B] tabular-nums">
            {selfDescription.length.toLocaleString()} / 5,000
          </p>
        </div>

        <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3 border-t border-[#E2E8F0] pt-4">
          <p className="text-xs text-[#64748B]">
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
