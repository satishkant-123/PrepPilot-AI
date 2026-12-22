import { getScoreMeta } from "../../utils/formatters";

export function MatchScoreRing({ score = 0, size = 124 }) {
  const clamped = Math.max(0, Math.min(100, Number(score) || 0));
  const strokeWidth = 9;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (clamped / 100) * circumference;
  const meta = getScoreMeta(clamped);

  return (
    <div className="flex flex-col items-center gap-2.5">
      <div className="relative" style={{ width: size, height: size }}>
        <svg className="-rotate-90" width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="var(--pp-accent)"
            strokeWidth={strokeWidth}
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={meta.strokeColor}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className={`text-3xl font-semibold tabular-nums ${meta.textClass}`}>{clamped}</span>
          <span className="text-[11px] text-[var(--pp-muted)]">of 100</span>
        </div>
      </div>
      <span className={`rounded-md px-2.5 py-0.5 text-xs font-medium ${meta.badgeClass}`}>
        {meta.label}
      </span>
      <p className="text-[11px] text-[var(--pp-muted)] text-center">
        AI-generated estimate, not a verified ATS score
      </p>
    </div>
  );
}
