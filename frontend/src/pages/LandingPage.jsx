import { ArrowRight, CalendarDays, FileSearch, FileText, MessageSquare } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import { fetchHealthStatus } from "../services/health.service";

const CAPABILITIES = [
  {
    icon: FileSearch,
    title: "Resume & Role Comparison",
    description:
      "Extract text from PDF resumes in memory and evaluate alignment against a specific job description with matched skills, missing skills, and severity-ranked gaps.",
  },
  {
    icon: MessageSquare,
    title: "Structured Interview Questions",
    description:
      "Review targeted technical and behavioral questions paired with interviewer intention notes and suggested answers tailored to the role.",
  },
  {
    icon: CalendarDays,
    title: "Day-by-Day Preparation Roadmap",
    description:
      "Follow a practical multi-day study schedule and track completed tasks directly inside your account.",
  },
  {
    icon: FileText,
    title: "Tailored Resume & PDF Export",
    description:
      "Refine generated resume sections while keeping contact details local, switch between Modern and Classic A4 layouts, and export selectable PDFs.",
  },
];

const WORKFLOW_STEPS = [
  {
    step: "01",
    title: "Add job description and resume",
    detail: "Paste the target role requirements and upload a text-based PDF or short background summary.",
  },
  {
    step: "02",
    title: "Review your preparation report",
    detail: "Inspect the estimated fit score, skill gaps, interview questions, and recommended study plan.",
  },
  {
    step: "03",
    title: "Tailor and export your resume",
    detail: "Edit wording in the Resume Builder, confirm every fact, and download an A4 PDF.",
  },
];

export function LandingPage() {
  const { isAuthenticated } = useAuth();
  const [status, setStatus] = useState(null);

  useEffect(() => {
    let active = true;
    fetchHealthStatus()
      .then((res) => {
        if (active) setStatus(res.httpStatus === 200 ? "Operational" : "Degraded");
      })
      .catch(() => {
        if (active) setStatus("Offline");
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="space-y-16">
      {/* Hero */}
      <section className="max-w-3xl space-y-5 pt-4">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#365D89]">
          Career Preparation Platform
        </p>
        <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-[#23384D] leading-tight">
          Structured resume analysis and interview preparation for your next role.
        </h1>
        <p className="text-base text-[#64748B] leading-relaxed max-w-2xl">
          PrepPilot AI organizes your resume against a target job description to surface skill gaps,
          likely interview questions, a day-wise study plan, and clean A4 resume exports in one
          focused workspace.
        </p>
        <div className="flex flex-wrap items-center gap-3 pt-2">
          <Link to={isAuthenticated ? "/dashboard" : "/register"} className="pp-btn-primary">
            {isAuthenticated ? "Open Workspace" : "Get started"}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
          {!isAuthenticated && (
            <Link to="/login" className="pp-btn-secondary">
              Sign in to existing account
            </Link>
          )}
        </div>
      </section>

      {/* Capabilities */}
      <section className="space-y-6">
        <div className="space-y-1">
          <h2 className="text-xl font-semibold text-[#23384D]">What you can prepare in one place</h2>
          <p className="text-sm text-[#64748B]">
            Built around clear, editable outputs rather than vague feedback.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {CAPABILITIES.map(({ icon: Icon, title, description }) => (
            <article key={title} className="pp-card p-6 space-y-2.5">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[#E9F0F7] text-[#365D89]">
                <Icon className="h-4 w-4" aria-hidden="true" />
              </span>
              <h3 className="text-[15px] font-semibold text-[#23384D]">{title}</h3>
              <p className="text-sm text-[#64748B] leading-relaxed">{description}</p>
            </article>
          ))}
        </div>
      </section>

      {/* Workflow */}
      <section className="pp-card p-6 sm:p-8 space-y-6">
        <h2 className="text-lg font-semibold text-[#23384D]">How the workflow fits together</h2>
        <div className="grid gap-6 md:grid-cols-3">
          {WORKFLOW_STEPS.map(({ step, title, detail }) => (
            <div key={step} className="space-y-1.5">
              <p className="text-xs font-semibold text-[#365D89] tabular-nums">{step}</p>
              <h3 className="text-sm font-semibold text-[#23384D]">{title}</h3>
              <p className="text-sm text-[#64748B] leading-relaxed">{detail}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Honest privacy & system status note */}
      <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-[#E2E8F0] pt-6 text-xs text-[#64748B]">
        <p className="max-w-xl leading-relaxed">
          Uploaded PDFs are parsed in memory and never stored permanently. Common emails and phone
          numbers are redacted before analysis, and contact details in the Resume Builder remain
          local.
        </p>
        {status && (
          <span
            className={`shrink-0 rounded-md border px-2.5 py-1 font-medium ${
              status === "Operational"
                ? "border-[#C7DDD6] bg-[#EEF4F2] text-[#3F6B5F]"
                : "border-[#EAD9BC] bg-[#FBF6EC] text-[#8A5D24]"
            }`}
          >
            API Status: {status}
          </span>
        )}
      </section>
    </div>
  );
}
