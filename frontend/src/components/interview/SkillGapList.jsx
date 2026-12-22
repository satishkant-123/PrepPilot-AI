import { getSeverityMeta } from "../../utils/formatters";

export function SkillGapList({ skillGaps = [] }) {
  if (skillGaps.length === 0) {
    return (
      <p className="text-sm text-[var(--pp-muted)]">
        No significant skill gaps identified for this target role.
      </p>
    );
  }

  return (
    <div className="divide-y divide-[var(--pp-border)]">
      {skillGaps.map((gap, idx) => {
        const meta = getSeverityMeta(gap.severity);
        return (
          <div key={`${gap.skill}-${idx}`} className="py-3 first:pt-0 last:pb-0 space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-medium text-[var(--pp-ink)]">{gap.skill}</span>
              <span
                className={`shrink-0 rounded-md px-2 py-0.5 text-[11px] font-medium ${meta.badgeClass}`}
              >
                {meta.label}
              </span>
            </div>
            {gap.recommendation && (
              <p className="text-xs text-[var(--pp-muted)] leading-relaxed">{gap.recommendation}</p>
            )}
          </div>
        );
      })}
    </div>
  );
}
