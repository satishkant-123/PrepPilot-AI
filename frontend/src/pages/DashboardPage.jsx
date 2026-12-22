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
        setState((prev) => ({
          ...prev,
          loading: false,
          error: extractApiError(err, "Failed to load dashboard data.").message,
        }));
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
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--pp-ink)]">Dashboard</h1>
          <p className="mt-1 text-sm text-[var(--pp-muted)]">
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
        <div role="alert" className="pp-badge-danger flex items-start gap-2.5 rounded-lg px-4 py-3 text-sm">
          <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" aria-hidden="true" />
          <span>{state.error}</span>
        </div>
      )}

      <section className="grid gap-4 sm:grid-cols-3">
        <div className="pp-card p-5 space-y-1">
          <p className="text-xs font-medium uppercase tracking-wide text-[var(--pp-muted)]">
            Saved Reports
          </p>
          <p className="text-3xl font-semibold text-[var(--pp-ink)] tabular-nums">
            {state.loading ? "—" : state.stats.total}
          </p>
          <p className="text-xs text-[var(--pp-muted)]">Stored in your workspace</p>
        </div>

        <div className="pp-card p-5 space-y-1">
          <p className="text-xs font-medium uppercase tracking-wide text-[var(--pp-muted)]">
            Average Match Estimate
          </p>
          <p className="text-3xl font-semibold text-[var(--pp-ink)] tabular-nums">
            {state.loading ? "—" : state.stats.total > 0 ? `${state.stats.avgScore}%` : "N/A"}
          </p>
          <p className="text-xs text-[var(--pp-muted)]">AI-generated estimate</p>
        </div>

        <div className="pp-card p-5 space-y-1">
          <p className="text-xs font-medium uppercase tracking-wide text-[var(--pp-muted)]">
            Highest Match Estimate
          </p>
          <p className="text-3xl font-semibold text-[var(--pp-ink)] tabular-nums">
            {state.loading ? "—" : state.stats.total > 0 ? `${state.stats.topScore}%` : "N/A"}
          </p>
          <p className="text-xs text-[var(--pp-muted)]">
            {state.stats.highMatchCount} strong fit report
            {state.stats.highMatchCount === 1 ? "" : "s"} (75+)
          </p>
        </div>
      </section>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-[var(--pp-ink)]">Recent Interview Reports</h2>
          {state.stats.total > 0 && (
            <Link to="/history" className="text-sm font-medium text-[var(--pp-primary)] hover:underline">
              View all history
            </Link>
          )}
        </div>

        {state.loading && (
          <div className="pp-card flex items-center justify-center py-12 text-sm text-[var(--pp-muted)]">
            <Loader2 className="mr-2 h-4 w-4 animate-spin text-[var(--pp-primary)]" aria-hidden="true" />
            Loading your reports...
          </div>
        )}

        {!state.loading && state.reports.length === 0 && (
          <div className="pp-card p-10 text-center space-y-3">
            <h3 className="text-base font-semibold text-[var(--pp-ink)]">No reports yet</h3>
            <p className="text-sm text-[var(--pp-muted)] max-w-md mx-auto">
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
          <div className="pp-card divide-y divide-[var(--pp-border)] overflow-hidden">
            {state.reports.map((report) => {
              const scoreMeta = getScoreMeta(report.matchScore);
              return (
                <Link
                  key={report._id}
                  to={`/reports/${report._id}`}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-4 transition hover:bg-[var(--pp-surface-alt)]"
                >
                  <div className="space-y-0.5 min-w-0">
                    <p className="truncate text-sm font-medium text-[var(--pp-ink)]">
                      {report.targetRole || report.title}
                    </p>
                    <p className="text-xs text-[var(--pp-muted)]">
                      {report.company ? `${report.company} · ` : ""}
                      {formatDate(report.createdAt)}
                    </p>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <span className={`rounded-md px-2.5 py-0.5 text-xs font-medium tabular-nums ${scoreMeta.badgeClass}`}>
                      {report.matchScore}% estimate
                    </span>
                    <ArrowRight className="h-4 w-4 text-[var(--pp-muted)]" aria-hidden="true" />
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
