import { Moon, Sun } from "lucide-react";
import { useTheme } from "../../hooks/useTheme";

export function ThemeToggle({ compact = false }) {
  const { isDark, toggleTheme } = useTheme();
  const label = isDark ? "Switch to light mode" : "Switch to dark mode";

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={label}
      aria-pressed={isDark}
      title={label}
      className={`inline-flex items-center justify-center gap-2 rounded-lg border border-[var(--pp-border)] bg-[var(--pp-surface)] text-xs font-medium text-[var(--pp-ink)] transition hover:bg-[var(--pp-surface-alt)] hover:border-[var(--pp-border-strong)] cursor-pointer ${
        compact ? "h-8 w-8 p-0" : "px-2.5 py-1.5"
      }`}
    >
      {isDark ? (
        <Sun className="h-4 w-4 shrink-0 text-[var(--pp-primary)]" aria-hidden="true" />
      ) : (
        <Moon className="h-4 w-4 shrink-0 text-[var(--pp-primary)]" aria-hidden="true" />
      )}
      {!compact && <span>{isDark ? "Light" : "Dark"}</span>}
    </button>
  );
}
