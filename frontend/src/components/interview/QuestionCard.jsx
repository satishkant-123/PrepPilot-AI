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
        className="w-full flex items-start justify-between gap-4 p-4 sm:p-5 text-left transition hover:bg-[#F7F8FA] cursor-pointer"
      >
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-[#64748B]">Question {index + 1}</span>
            {showDifficulty && item.difficulty && (
              <span
                className={`rounded-md border px-2 py-0.5 text-[11px] font-medium capitalize ${getDifficultyMeta(
                  item.difficulty
                )}`}
              >
                {item.difficulty}
              </span>
            )}
          </div>
          <h3 className="text-sm sm:text-[15px] font-medium text-[#23384D] leading-snug">
            {item.question}
          </h3>
        </div>
        <ChevronDown
          className={`h-4 w-4 mt-1 shrink-0 text-[#64748B] transition-transform ${
            expanded ? "rotate-180" : ""
          }`}
          aria-hidden="true"
        />
      </button>

      {expanded && (
        <div className="border-t border-[#E2E8F0] bg-[#F7F8FA] p-4 sm:p-5 space-y-4">
          {item.intention && (
            <div className="space-y-1">
              <p className="text-xs font-semibold uppercase tracking-wide text-[#365D89]">
                Interviewer Intention
              </p>
              <p className="text-sm text-[#23384D] leading-relaxed">{item.intention}</p>
            </div>
          )}

          <div className="space-y-1">
            <p className="text-xs font-semibold uppercase tracking-wide text-[#568779]">
              Suggested Answer
            </p>
            <p className="text-sm text-[#23384D] leading-relaxed whitespace-pre-line">
              {item.answer}
            </p>
          </div>
        </div>
      )}
    </article>
  );
}
