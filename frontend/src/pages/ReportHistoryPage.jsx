import {
  AlertCircle,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  FilePlus2,
  Loader2,
  Search,
  Trash2,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ConfirmModal } from "../components/common/ConfirmModal";
import { deleteInterviewReport, listInterviewReports } from "../services/interview.service";
import { extractApiError } from "../utils/errors";
import { formatDate, getScoreMeta } from "../utils/formatters";

export function ReportHistoryPage() {
  const [search, setSearch] = useState("");
  const [minScore, setMinScore] = useState("");
  const [sortBy, setSortBy] = useState("newest");
  const [page, setPage] = useState(1);

  const [state, setState] = useState({
    loading: true,
    error: "",
    reports: [],
    pagination: { page: 1, totalPages: 1, totalItems: 0, hasNext: false, hasPrev: false },
  });

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadReports = useCallback(async () => {
    setState((prev) => ({ ...prev, loading: true, error: "" }));
    try {
      const params = { page, limit: 8, sortBy };
      if (search.trim()) params.search = search.trim();
      if (minScore !== "") params.minScore = Number(minScore);

      const data = await listInterviewReports(params);
      setState({
        loading: false,
        error: "",
        reports: data.reports ?? [],
        pagination: data.pagination ?? {
          page: 1,
          totalPages: 1,
          totalItems: 0,
          hasNext: false,
          hasPrev: false,
        },
      });
    } catch (err) {
      setState((prev) => ({
        ...prev,
        loading: false,
        error: extractApiError(err, "Unable to load report history.").message,
      }));
    }
  }, [page, search, minScore, sortBy]);

  useEffect(() => {
    const timer = setTimeout(loadReports, 200);
    return () => clearTimeout(timer);
  }, [loadReports]);

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteInterviewReport(deleteTarget._id);
      setDeleteTarget(null);
      await loadReports();
    } catch (err) {
      setState((prev) => ({
        ...prev,
        error: extractApiError(err, "Failed to delete report.").message,
      }));
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--pp-ink)]">
            Report History
          </h1>
          <p className="mt-1 text-sm text-[var(--pp-muted)]">
            Search, filter, revisit, or remove saved interview preparation reports.
          </p>
        </div>

        <Link to="/analyze" className="pp-btn-primary">
          <FilePlus2 className="h-4 w-4" aria-hidden="true" />
          New Analysis
        </Link>
      </div>

      <div className="pp-card p-4 grid gap-3 sm:grid-cols-4">
        <div className="relative sm:col-span-2">
          <Search
            className="h-4 w-4 text-[var(--pp-muted)] absolute left-3 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            type="search"
            aria-label="Search reports"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search by role, title, or company..."
            className="pp-input pl-9"
          />
        </div>

        <select
          aria-label="Filter by minimum score"
          value={minScore}
          onChange={(e) => {
            setMinScore(e.target.value);
            setPage(1);
          }}
          className="pp-input"
        >
          <option value="">All scores</option>
          <option value="75">Strong Fit (75+)</option>
          <option value="50">Moderate+ (50+)</option>
        </select>

        <select
          aria-label="Sort reports"
          value={sortBy}
          onChange={(e) => {
            setSortBy(e.target.value);
            setPage(1);
          }}
          className="pp-input"
        >
          <option value="newest">Newest first</option>
          <option value="oldest">Oldest first</option>
          <option value="score_desc">Highest score</option>
          <option value="score_asc">Lowest score</option>
        </select>
      </div>

      {state.error && (
        <div role="alert" className="pp-badge-danger flex items-start gap-2.5 rounded-lg px-4 py-3 text-sm">
          <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" aria-hidden="true" />
          <span>{state.error}</span>
        </div>
      )}

      {state.loading && (
        <div className="pp-card flex items-center justify-center py-12 text-sm text-[var(--pp-muted)]">
          <Loader2 className="mr-2 h-4 w-4 animate-spin text-[var(--pp-primary)]" aria-hidden="true" />
          Loading report history...
        </div>
      )}

      {!state.loading && state.reports.length === 0 && (
        <div className="pp-card p-10 text-center space-y-2">
          <h2 className="text-base font-semibold text-[var(--pp-ink)]">No matching reports</h2>
          <p className="text-sm text-[var(--pp-muted)]">
            {search || minScore
              ? "Try clearing your search term or score filter."
              : "Create your first interview analysis to build your history."}
          </p>
        </div>
      )}

      {!state.loading && state.reports.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2">
          {state.reports.map((report) => {
            const scoreMeta = getScoreMeta(report.matchScore);
            return (
              <article key={report._id} className="pp-card p-5 flex flex-col justify-between gap-4">
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h2 className="truncate text-[15px] font-semibold text-[var(--pp-ink)]">
                        {report.targetRole || report.title}
                      </h2>
                      <p className="text-xs text-[var(--pp-muted)] mt-0.5">
                        {report.company ? `${report.company} · ` : ""}
                        {formatDate(report.createdAt)}
                      </p>
                    </div>
                    <span className={`shrink-0 rounded-md px-2 py-0.5 text-xs font-medium tabular-nums ${scoreMeta.badgeClass}`}>
                      {report.matchScore}%
                    </span>
                  </div>
                  {report.summary && (
                    <p className="text-sm text-[var(--pp-muted)] line-clamp-2 leading-relaxed">
                      {report.summary}
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-[var(--pp-border)]">
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(report)}
                    className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium text-[var(--pp-danger-text)] hover:bg-[var(--pp-danger-soft)] cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Delete
                  </button>

                  <Link
                    to={`/reports/${report._id}`}
                    className="inline-flex items-center gap-1 text-sm font-medium text-[var(--pp-primary)] hover:underline"
                  >
                    Open report
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {!state.loading && state.pagination.totalPages > 1 && (
        <div className="flex items-center justify-between pt-1">
          <p className="text-xs text-[var(--pp-muted)]">
            Page {state.pagination.page} of {state.pagination.totalPages} (
            {state.pagination.totalItems} total)
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={!state.pagination.hasPrev}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="pp-btn-secondary py-1.5 px-3 text-xs"
            >
              <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Previous
            </button>
            <button
              type="button"
              disabled={!state.pagination.hasNext}
              onClick={() => setPage((p) => p + 1)}
              className="pp-btn-secondary py-1.5 px-3 text-xs"
            >
              Next
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete interview report?"
        description={`This will permanently remove "${
          deleteTarget?.targetRole || deleteTarget?.title || "this report"
        }", its roadmap progress, and any linked tailored resume.`}
        confirmLabel="Delete report"
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
