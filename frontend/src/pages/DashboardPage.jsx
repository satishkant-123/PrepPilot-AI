import { AlertCircle, ArrowRight, FilePlus2, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import { listInterviewReports } from "../services/interview.service";
import { extractApiError } from "../utils/errors";
import { formatDate, getScoreMeta } from "../utils/formatters";

export function DashboardPage() {
  const { user } = useAuth();
  const [state, setState] = useState({
    loading: true,
    error: "",
    reports: [],
    stats: { total: 0, avgScore: 0, topScore: 0, highMatchCount: 0 },
  });

  useEffect(() => {
    let active = true;
    async function loadDashboard() {
      try {
        const data = await listInterviewReports({ page: 1, limit: 6, sortBy: "newest" });
        if (!active) return;
        setState({
          loading: false,
          error: "",
          reports: data.reports ?? [],
          stats: data.stats ?? { total: 0, avgScore: 0, topScore: 0, highMatchCount: 0 },
        });
      } catch (err) {
        if (!active) return;
        const parsed = extractApiError(err, "Failed to load dashboard data.");
        setState((prev) => ({ ...prev, loading: false, error: parsed.message }));
      }
    }
    loadDashboard();
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="space-y-8">
      <section className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#23384D]">Dashboard</h1>
          <p className="mt-1 text-sm text-[#64748B]">
            Welcome back, {user?.username}. Summary of your saved interview analyses.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link to="/resume-builder" className="pp-btn-secondary">
            Resume Builder
          </Link>
          <Link to="/analyze" className="pp-btn-primary">
            <FilePlus2 className="h-4 w-4" aria-hidden="true" />
            New Analysis
          </Link>
        </div>
      </section>

      {state.error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-lg border border-[#E9CACA] bg-[#FDF3F3] px-4 py-3 text-sm text-[#8E3C3C]"
        >
          <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" aria-hidden="true" />
          <span>{state.error}</span>
        </div>
      )}

      {/* Real DB Summary KPIs */}
      <section className="grid gap-4 sm:grid-cols-3">
        <div className="pp-card p-5 space-y-1">
          <p className="text-xs font-medium uppercase tracking-wide text-[#64748B]">
            Saved Reports
          </p>
          <p className="text-3xl font-semibold text-[#23384D] tabular-nums">
            {state.loading ? "—" : state.stats.total}
          </p>
          <p className="text-xs text-[#64748B]">Stored in your workspace</p>
        </div>

        <div className="pp-card p-5 space-y-1">
          <p className="text-xs font-medium uppercase tracking-wide text-[#64748B]">
            Average Match Estimate
          </p>
          <p className="text-3xl font-semibold text-[#23384D] tabular-nums">
            {state.loading ? "—" : state.stats.total > 0 ? `${state.stats.avgScore}%` : "N/A"}
          </p>
          <p className="text-xs text-[#64748B]">AI-generated estimate</p>
        </div>

        <div className="pp-card p-5 space-y-1">
          <p className="text-xs font-medium uppercase tracking-wide text-[#64748B]">
            Highest Match Estimate
          </p>
          <p className="text-3xl font-semibold text-[#23384D] tabular-nums">
            {state.loading ? "—" : state.stats.total > 0 ? `${state.stats.topScore}%` : "N/A"}
          </p>
          <p className="text-xs text-[#64748B]">
            {state.stats.highMatchCount} strong fit report
            {state.stats.highMatchCount === 1 ? "" : "s"} (75+)
          </p>
        </div>
      </section>

      {/* Recent Reports */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-[#23384D]">Recent Interview Reports</h2>
          {state.stats.total > 0 && (
            <Link to="/history" className="text-sm font-medium text-[#365D89] hover:underline">
              View all history
            </Link>
          )}
        </div>

        {state.loading && (
          <div className="pp-card flex items-center justify-center py-12 text-sm text-[#64748B]">
            <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#365D89]" aria-hidden="true" />
            Loading your reports...
          </div>
        )}

        {!state.loading && state.reports.length === 0 && (
          <div className="pp-card p-10 text-center space-y-3">
            <h3 className="text-base font-semibold text-[#23384D]">No reports yet</h3>
            <p className="text-sm text-[#64748B] max-w-md mx-auto">
              Upload a text-based PDF resume and paste a target job description to create your first
              preparation report.
            </p>
            <div className="pt-2">
              <Link to="/analyze" className="pp-btn-primary">
                <FilePlus2 className="h-4 w-4" aria-hidden="true" />
                Start your first analysis
              </Link>
            </div>
          </div>
        )}

        {!state.loading && state.reports.length > 0 && (
          <div className="pp-card divide-y divide-[#E2E8F0] overflow-hidden">
            {state.reports.map((report) => {
              const scoreMeta = getScoreMeta(report.matchScore);
              return (
                <Link
                  key={report._id}
                  to={`/reports/${report._id}`}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-4 transition hover:bg-[#F7F8FA]"
                >
                  <div className="space-y-0.5 min-w-0">
                    <p className="truncate text-sm font-medium text-[#23384D]">
                      {report.targetRole || report.title}
                    </p>
                    <p className="text-xs text-[#64748B]">
                      {report.company ? `${report.company} · ` : ""}
                      {formatDate(report.createdAt)}
                    </p>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <span
                      className={`rounded-md border px-2.5 py-0.5 text-xs font-medium tabular-nums ${scoreMeta.badgeClass}`}
                    >
                      {report.matchScore}% estimate
                    </span>
                    <ArrowRight className="h-4 w-4 text-[#94A3B8]" aria-hidden="true" />
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
