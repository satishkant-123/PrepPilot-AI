import {
  Compass,
  FilePlus2,
  FileText,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  X,
} from "lucide-react";
import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";
import { ThemeToggle } from "../common/ThemeToggle";

const WORKSPACE_LINKS = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/analyze", label: "New Analysis", icon: FilePlus2 },
  { to: "/history", label: "Report History", icon: History },
  { to: "/resume-builder", label: "Resume Builder", icon: FileText },
];

export function AppShell({ children }) {
  const { user, isAuthenticated, isBootstrapping, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  async function handleLogout() {
    setMobileMenuOpen(false);
    await logout();
    navigate("/login", { replace: true });
  }

  function isLinkActive(to) {
    if (to === "/resume-builder") {
      return location.pathname === "/resume-builder" || location.pathname.endsWith("/resume");
    }
    if (to === "/history") {
      return (
        location.pathname === "/history" ||
        (location.pathname.startsWith("/reports/") && !location.pathname.endsWith("/resume"))
      );
    }
    return location.pathname === to;
  }

  if (!isBootstrapping && isAuthenticated) {
    return (
      <div className="min-h-screen bg-[var(--pp-bg)] text-[var(--pp-ink)] flex flex-col lg:flex-row">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:flex lg:w-60 lg:flex-col lg:fixed lg:inset-y-0 border-r border-[var(--pp-border)] bg-[var(--pp-surface)]">
          <div className="h-16 px-5 flex items-center justify-between border-b border-[var(--pp-border)]">
            <Link to="/dashboard" className="flex items-center gap-2.5">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--pp-accent)] text-[var(--pp-primary)]">
                <Compass className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="text-[15px] font-semibold tracking-tight text-[var(--pp-ink)]">
                PrepPilot AI
              </span>
            </Link>
            <ThemeToggle compact />
          </div>

          <nav className="flex-1 px-3 py-5 space-y-1" aria-label="Workspace navigation">
            {WORKSPACE_LINKS.map(({ to, label, icon: Icon }) => {
              const active = isLinkActive(to);
              return (
                <Link
                  key={to}
                  to={to}
                  className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition ${
                    active
                      ? "bg-[var(--pp-accent)] text-[var(--pp-primary)]"
                      : "text-[var(--pp-muted)] hover:bg-[var(--pp-surface-alt)] hover:text-[var(--pp-ink)]"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{label}</span>
                </Link>
              );
            })}
          </nav>

          <div className="border-t border-[var(--pp-border)] p-4 space-y-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-[var(--pp-ink)]">{user?.username}</p>
              <p className="truncate text-xs text-[var(--pp-muted)]">{user?.email}</p>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="pp-btn-secondary w-full py-2 text-xs"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              Sign out
            </button>
          </div>
        </aside>

        {/* Mobile Topbar */}
        <header className="lg:hidden sticky top-0 z-30 h-14 px-4 flex items-center justify-between border-b border-[var(--pp-border)] bg-[var(--pp-surface)]">
          <Link to="/dashboard" className="flex items-center gap-2">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--pp-accent)] text-[var(--pp-primary)]">
              <Compass className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="text-sm font-semibold text-[var(--pp-ink)]">PrepPilot AI</span>
          </Link>
          <div className="flex items-center gap-2">
            <ThemeToggle compact />
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
              className="rounded-lg border border-[var(--pp-border)] p-1.5 text-[var(--pp-ink)] hover:bg-[var(--pp-surface-alt)]"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </header>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden fixed inset-0 z-40 flex">
            <div
              className="fixed inset-0 bg-[var(--pp-overlay)]"
              onClick={() => setMobileMenuOpen(false)}
              aria-hidden="true"
            />
            <nav
              className="relative z-50 w-64 max-w-[80vw] bg-[var(--pp-surface)] border-r border-[var(--pp-border)] flex flex-col"
              aria-label="Mobile navigation"
            >
              <div className="h-14 px-4 flex items-center justify-between border-b border-[var(--pp-border)]">
                <span className="text-sm font-semibold text-[var(--pp-ink)]">PrepPilot AI</span>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Close menu"
                  className="rounded-lg p-1 text-[var(--pp-muted)] hover:bg-[var(--pp-surface-alt)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="flex-1 px-3 py-4 space-y-1">
                {WORKSPACE_LINKS.map(({ to, label, icon: Icon }) => {
                  const active = isLinkActive(to);
                  return (
                    <Link
                      key={to}
                      to={to}
                      onClick={() => setMobileMenuOpen(false)}
                      className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium ${
                        active
                          ? "bg-[var(--pp-accent)] text-[var(--pp-primary)]"
                          : "text-[var(--pp-muted)] hover:bg-[var(--pp-surface-alt)] hover:text-[var(--pp-ink)]"
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{label}</span>
                    </Link>
                  );
                })}
              </div>
              <div className="border-t border-[var(--pp-border)] p-4 space-y-2.5">
                <p className="truncate text-sm font-medium text-[var(--pp-ink)]">{user?.username}</p>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="pp-btn-secondary w-full py-2 text-xs"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  Sign out
                </button>
              </div>
            </nav>
          </div>
        )}

        <main className="flex-1 lg:pl-60">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-7 sm:py-9">{children}</div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--pp-bg)] text-[var(--pp-ink)] flex flex-col">
      <header className="sticky top-0 z-20 border-b border-[var(--pp-border)] bg-[var(--pp-surface)]">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-2.5">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--pp-accent)] text-[var(--pp-primary)]">
              <Compass className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="text-[15px] font-semibold tracking-tight text-[var(--pp-ink)]">
              PrepPilot AI
            </span>
          </Link>

          <nav className="flex items-center gap-2" aria-label="Public navigation">
            <ThemeToggle compact />
            <Link
              to="/login"
              className="rounded-lg px-3 py-2 text-sm font-medium text-[var(--pp-muted)] transition hover:text-[var(--pp-ink)]"
            >
              Sign in
            </Link>
            <Link to="/register" className="pp-btn-primary py-2 px-3.5 text-sm">
              Create account
            </Link>
          </nav>
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-6xl px-4 sm:px-6 py-10 sm:py-14">
        {children}
      </main>

      <footer className="border-t border-[var(--pp-border)] bg-[var(--pp-surface)] py-6">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[var(--pp-muted)]">
          <span>PrepPilot AI — Structured resume analysis and interview preparation</span>
          <span>Match scores are AI-generated estimates, not verified ATS scores</span>
        </div>
      </footer>
    </div>
  );
}
