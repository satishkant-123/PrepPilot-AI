import { CheckSquare, Square } from "lucide-react";

export function RoadmapTimeline({
  preparationPlan = [],
  completedTasks = [],
  onToggleTask,
  busyTaskKey = null,
}) {
  const completedSet = new Set(completedTasks);
  const totalTasks = preparationPlan.reduce(
    (sum, day) => sum + (Array.isArray(day.tasks) ? day.tasks.length : 0),
    0
  );
  const completedCount = preparationPlan.reduce((sum, day) => {
    const tasks = Array.isArray(day.tasks) ? day.tasks : [];
    return (
      sum + tasks.filter((_, idx) => completedSet.has(`day-${day.day}-task-${idx}`)).length
    );
  }, 0);
  const progressPct = totalTasks > 0 ? Math.round((completedCount / totalTasks) * 100) : 0;

  return (
    <div className="space-y-4">
      <div className="pp-card p-4 space-y-2.5">
        <div className="flex items-center justify-between text-sm">
          <span className="font-medium text-[var(--pp-ink)]">Completion Progress</span>
          <span className="font-medium text-[var(--pp-success-text)] tabular-nums">
            {completedCount} of {totalTasks} completed ({progressPct}%)
          </span>
        </div>
        <div className="h-2 w-full rounded-full bg-[var(--pp-accent)] overflow-hidden">
          <div
            className="h-full rounded-full bg-[var(--pp-success)] transition-all"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      <div className="space-y-3">
        {preparationPlan.map((dayItem) => (
          <section key={dayItem.day} className="pp-card p-4 sm:p-5 space-y-3">
            <div className="flex items-center gap-3">
              <span className="inline-flex h-7 px-2.5 items-center justify-center rounded-md bg-[var(--pp-accent)] text-xs font-semibold text-[var(--pp-primary)]">
                Day {dayItem.day}
              </span>
              <h3 className="text-sm font-semibold text-[var(--pp-ink)]">{dayItem.focus}</h3>
            </div>

            <ul className="space-y-1.5">
              {(dayItem.tasks ?? []).map((task, idx) => {
                const taskKey = `day-${dayItem.day}-task-${idx}`;
                const checked = completedSet.has(taskKey);
                const busy = busyTaskKey === taskKey;

                return (
                  <li key={taskKey}>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => onToggleTask(taskKey, !checked)}
                      className={`w-full flex items-start gap-2.5 rounded-lg border px-3 py-2 text-left text-sm transition cursor-pointer ${
                        checked
                          ? "border-[var(--pp-success-border)] bg-[var(--pp-success-soft)] text-[var(--pp-muted)] line-through"
                          : "border-[var(--pp-border)] bg-[var(--pp-surface)] text-[var(--pp-ink)] hover:bg-[var(--pp-surface-alt)]"
                      } disabled:opacity-60`}
                    >
                      {checked ? (
                        <CheckSquare
                          className="h-4 w-4 mt-0.5 shrink-0 text-[var(--pp-success)]"
                          aria-hidden="true"
                        />
                      ) : (
                        <Square
                          className="h-4 w-4 mt-0.5 shrink-0 text-[var(--pp-muted)]"
                          aria-hidden="true"
                        />
                      )}
                      <span>{task}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
