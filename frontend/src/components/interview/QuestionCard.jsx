import { ChevronDown } from "lucide-react";
import { useState } from "react";
import { getDifficultyMeta } from "../../utils/formatters";

export function QuestionCard({ index, item, showDifficulty = false }) {
  const [expanded, setExpanded] = useState(index === 0);

  return (
    <article className="pp-card overflow-hidden">
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        aria-expanded={expanded}
        className="w-full flex items-start justify-between gap-4 p-4 sm:p-5 text-left transition hover:bg-[var(--pp-surface-alt)] cursor-pointer"
      >
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-[var(--pp-muted)]">
              Question {index + 1}
            </span>
            {showDifficulty && item.difficulty && (
              <span
                className={`rounded-md px-2 py-0.5 text-[11px] font-medium capitalize ${getDifficultyMeta(
                  item.difficulty
                )}`}
              >
                {item.difficulty}
              </span>
            )}
          </div>
          <h3 className="text-sm sm:text-[15px] font-medium text-[var(--pp-ink)] leading-snug">
            {item.question}
          </h3>
        </div>
        <ChevronDown
          className={`h-4 w-4 mt-1 shrink-0 text-[var(--pp-muted)] transition-transform ${
            expanded ? "rotate-180" : ""
          }`}
          aria-hidden="true"
        />
      </button>

      {expanded && (
        <div className="border-t border-[var(--pp-border)] bg-[var(--pp-surface-alt)] p-4 sm:p-5 space-y-4">
          {item.intention && (
            <div className="space-y-1">
              <p className="text-xs font-semibold uppercase tracking-wide text-[var(--pp-primary)]">
                Interviewer Intention
              </p>
              <p className="text-sm text-[var(--pp-ink)] leading-relaxed">{item.intention}</p>
            </div>
          )}

          <div className="space-y-1">
            <p className="text-xs font-semibold uppercase tracking-wide text-[var(--pp-success-text)]">
              Suggested Answer
            </p>
            <p className="text-sm text-[var(--pp-ink)] leading-relaxed whitespace-pre-line">
              {item.answer}
            </p>
          </div>
        </div>
      )}
    </article>
  );
}
