import { FileText, LogOut, ShieldCheck, Sparkles, UserCheck } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";

export function DashboardPlaceholderPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [loggingOut, setLoggingOut] = useState(false);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await logout();
      navigate("/login", { replace: true });
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <div className="space-y-8">
      <section className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-medium text-emerald-300">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            Protected Session Active
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
            Welcome, {user?.username}
          </h1>
          <p className="text-sm text-slate-400">Signed in as {user?.email}</p>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          disabled={loggingOut}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800/80 px-4 py-2 text-sm font-medium text-slate-200 transition hover:bg-slate-700 hover:text-white focus:outline-none focus:ring-2 focus:ring-indigo-400 disabled:opacity-60"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          {loggingOut ? "Signing out..." : "Sign out"}
        </button>
      </section>

      <section className="grid gap-4 md:grid-cols-3">
        <article className="rounded-2xl border border-slate-800/80 bg-slate-900/40 p-5 space-y-2">
          <UserCheck className="h-5 w-5 text-indigo-400" aria-hidden="true" />
          <h2 className="font-semibold text-white">Secure Cookie Auth</h2>
          <p className="text-sm text-slate-400">
            Your session uses an HTTP-only JWT cookie with server-side logout revocation. No tokens
            are stored in browser localStorage.
          </p>
        </article>

        <article className="rounded-2xl border border-slate-800/80 bg-slate-900/40 p-5 space-y-2">
          <Sparkles className="h-5 w-5 text-violet-400" aria-hidden="true" />
          <h2 className="font-semibold text-white">AI Analysis (Phase 4)</h2>
          <p className="text-sm text-slate-400">
            Resume upload, job description parsing, match scoring, skill gaps, and interview prep
            roadmaps will appear here next.
          </p>
        </article>

        <article className="rounded-2xl border border-slate-800/80 bg-slate-900/40 p-5 space-y-2">
          <FileText className="h-5 w-5 text-indigo-400" aria-hidden="true" />
          <h2 className="font-semibold text-white">Resume PDF Export (Phase 5)</h2>
          <p className="text-sm text-slate-400">
            Tailored modern and classic ATS-friendly PDF resume generation will be added once
            Chromium setup is reviewed.
          </p>
        </article>
      </section>
    </div>
  );
}
