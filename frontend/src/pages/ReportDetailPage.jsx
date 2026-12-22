import {
  AlertCircle,
  ArrowLeft,
  CalendarDays,
  Code2,
  FileText,
  LayoutDashboard,
  Loader2,
  MessageSquare,
  Trash2,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ConfirmModal } from "../components/common/ConfirmModal";
import { MatchScoreRing } from "../components/interview/MatchScoreRing";
import { QuestionCard } from "../components/interview/QuestionCard";
import { RoadmapTimeline } from "../components/interview/RoadmapTimeline";
import { SkillGapList } from "../components/interview/SkillGapList";
import {
  deleteInterviewReport,
  getInterviewReport,
  updateRoadmapTask,
} from "../services/interview.service";
import { extractApiError } from "../utils/errors";
import { formatDate } from "../utils/formatters";

const TABS = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "technical", label: "Technical Q&A", icon: Code2 },
  { id: "behavioral", label: "Behavioral Q&A", icon: MessageSquare },
  { id: "roadmap", label: "Prep Roadmap", icon: CalendarDays },
];

export function ReportDetailPage() {
  const { reportId } = useParams();
  const navigate = useNavigate();

  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeTab, setActiveTab] = useState("overview");
  const [busyTaskKey, setBusyTaskKey] = useState(null);
  const [showDelete, setShowDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError("");
      try {
        const fetched = await getInterviewReport(reportId);
        if (active) setReport(fetched);
      } catch (err) {
        if (active) {
          setError(extractApiError(err, "Unable to load this interview report.").message);
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [reportId]);

  async function handleToggleTask(taskKey, completed) {
    setBusyTaskKey(taskKey);
    try {
      const updatedTasks = await updateRoadmapTask(reportId, taskKey, completed);
      setReport((prev) => (prev ? { ...prev, completedTasks: updatedTasks } : prev));
    } catch (err) {
      setError(extractApiError(err, "Unable to update task progress.").message);
    } finally {
      setBusyTaskKey(null);
    }
  }

  async function handleDelete() {
    setDeleting(true);
    try {
      await deleteInterviewReport(reportId);
      navigate("/history", { replace: true });
    } catch (err) {
      setError(extractApiError(err, "Unable to delete report.").message);
      setShowDelete(false);
      setDeleting(false);
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center text-sm text-[#64748B]">
        <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#365D89]" aria-hidden="true" />
        Loading interview report...
      </div>
    );
  }

  if (error && !report) {
    return (
      <div className="mx-auto max-w-lg pp-card p-8 text-center space-y-4">
        <AlertCircle className="mx-auto h-6 w-6 text-[#A04747]" aria-hidden="true" />
        <p className="text-sm text-[#23384D]">{error}</p>
        <Link to="/dashboard" className="pp-btn-secondary">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Dashboard
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <Link
            to="/history"
            className="inline-flex items-center gap-1 text-xs font-medium text-[#64748B] hover:text-[#23384D]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to Report History
          </Link>
          <h1 className="text-2xl font-semibold tracking-tight text-[#23384D]">
            {report.targetRole || report.title}
          </h1>
          <p className="text-xs text-[#64748B]">
            {report.company ? `${report.company} · ` : ""}
            Created {formatDate(report.createdAt)}
            {report.aiModel ? ` · Model: ${report.aiModel}` : ""}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start">
          <Link to={`/reports/${report._id}/resume`} className="pp-btn-primary">
            <FileText className="h-4 w-4" aria-hidden="true" />
            Build Tailored Resume
          </Link>
          <button
            type="button"
            onClick={() => setShowDelete(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E9CACA] bg-[#FDF3F3] px-3.5 py-2.5 text-sm font-medium text-[#8E3C3C] transition hover:bg-[#FAE6E6] cursor-pointer"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            Delete
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-lg border border-[#E9CACA] bg-[#FDF3F3] px-4 py-3 text-sm text-[#8E3C3C]"
        >
          <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-8 space-y-5 order-2 lg:order-1">
          <nav
            className="flex flex-wrap gap-1 border-b border-[#E2E8F0]"
            aria-label="Report sections"
          >
            {TABS.map(({ id, label, icon: Icon }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className={`inline-flex items-center gap-2 border-b-2 px-3.5 py-2.5 text-sm font-medium transition -mb-px cursor-pointer ${
                    active
                      ? "border-[#365D89] text-[#365D89]"
                      : "border-transparent text-[#64748B] hover:text-[#23384D]"
                  }`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  {label}
                </button>
              );
            })}
          </nav>

          {activeTab === "overview" && (
            <div className="space-y-4">
              <section className="pp-card p-5 space-y-2">
                <h2 className="text-sm font-semibold text-[#23384D]">Executive Summary</h2>
                <p className="text-sm text-[#64748B] leading-relaxed">{report.summary}</p>
              </section>

              <div className="grid gap-4 sm:grid-cols-2">
                <section className="pp-card p-5 space-y-3">
                  <h2 className="text-sm font-semibold text-[#3F6B5F]">
                    Matched Skills ({report.matchedSkills?.length ?? 0})
                  </h2>
                  <div className="flex flex-wrap gap-1.5">
                    {(report.matchedSkills ?? []).length > 0 ? (
                      report.matchedSkills.map((skill) => (
                        <span
                          key={skill}
                          className="rounded-md border border-[#C7DDD6] bg-[#EEF4F2] px-2.5 py-1 text-xs text-[#3F6B5F]"
                        >
                          {skill}
                        </span>
                      ))
                    ) : (
                      <p className="text-xs text-[#64748B]">None explicitly matched.</p>
                    )}
                  </div>
                </section>

                <section className="pp-card p-5 space-y-3">
                  <h2 className="text-sm font-semibold text-[#8E3C3C]">
                    Missing Skills ({report.missingSkills?.length ?? 0})
                  </h2>
                  <div className="flex flex-wrap gap-1.5">
                    {(report.missingSkills ?? []).length > 0 ? (
                      report.missingSkills.map((skill) => (
                        <span
                          key={skill}
                          className="rounded-md border border-[#E9CACA] bg-[#FDF3F3] px-2.5 py-1 text-xs text-[#8E3C3C]"
                        >
                          {skill}
                        </span>
                      ))
                    ) : (
                      <p className="text-xs text-[#64748B]">No major missing skills identified.</p>
                    )}
                  </div>
                </section>
              </div>

              <section className="pp-card p-5 space-y-2.5">
                <h2 className="text-sm font-semibold text-[#23384D]">Candidate Strengths</h2>
                <ul className="space-y-1.5 list-disc list-inside text-sm text-[#64748B] leading-relaxed">
                  {(report.strengths ?? []).map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              </section>

              <section className="pp-card p-5 space-y-2.5">
                <h2 className="text-sm font-semibold text-[#23384D]">
                  Resume Improvement Recommendations
                </h2>
                <ul className="space-y-1.5 list-disc list-inside text-sm text-[#64748B] leading-relaxed">
                  {(report.resumeRecommendations ?? []).map((rec, idx) => (
                    <li key={idx}>{rec}</li>
                  ))}
                </ul>
              </section>
            </div>
          )}

          {activeTab === "technical" && (
            <div className="space-y-3">
              {(report.technicalQuestions ?? []).map((item, idx) => (
                <QuestionCard key={idx} index={idx} item={item} showDifficulty />
              ))}
            </div>
          )}

          {activeTab === "behavioral" && (
            <div className="space-y-3">
              {(report.behavioralQuestions ?? []).map((item, idx) => (
                <QuestionCard key={idx} index={idx} item={item} />
              ))}
            </div>
          )}

          {activeTab === "roadmap" && (
            <RoadmapTimeline
              preparationPlan={report.preparationPlan ?? []}
              completedTasks={report.completedTasks ?? []}
              onToggleTask={handleToggleTask}
              busyTaskKey={busyTaskKey}
            />
          )}
        </div>

        <aside className="lg:col-span-4 space-y-4 order-1 lg:order-2">
          <div className="pp-card p-6 space-y-4">
            <MatchScoreRing score={report.matchScore} />
            {report.matchScoreExplanation && (
              <p className="text-xs text-[#64748B] leading-relaxed border-t border-[#E2E8F0] pt-4">
                {report.matchScoreExplanation}
              </p>
            )}
          </div>

          <div className="pp-card p-5 space-y-3">
            <h2 className="text-sm font-semibold text-[#23384D]">Skill Gaps by Severity</h2>
            <SkillGapList skillGaps={report.skillGaps ?? []} />
          </div>

          {report.resumeFileName && (
            <div className="pp-card px-4 py-3 text-xs text-[#64748B]">
              Source PDF: <span className="font-medium text-[#23384D]">{report.resumeFileName}</span>
            </div>
          )}
        </aside>
      </div>

      <ConfirmModal
        open={showDelete}
        title="Delete interview report?"
        description="This report, its roadmap progress, and any linked tailored resume will be permanently removed."
        confirmLabel="Delete report"
        loading={deleting}
        onCancel={() => setShowDelete(false)}
        onConfirm={handleDelete}
      />
    </div>
  );
}
