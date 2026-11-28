import type { PatternSummary, Exercise } from "@/lib/types";
import { cn } from "@/lib/utils";
import { describeAnswer, humanize } from "./format";

export function ClassPatternsPanel({
  patterns,
  exercises,
  names,
  selected,
  onSelect,
}: {
  patterns: PatternSummary[];
  exercises: Exercise[];
  names: Map<string, string>;
  selected: string | null;
  onSelect: (misconception: string | null) => void;
}) {
  return (
    <section aria-labelledby="patterns-heading" className="space-y-3">
      <div>
        <h2 id="patterns-heading" className="text-lg font-semibold">
          Common mistakes
        </h2>
        <p className="text-sm text-muted-foreground">Select one to highlight those students.</p>
      </div>

      {patterns.length === 0 ? (
        <p className="text-sm text-muted-foreground">No shared mistakes yet.</p>
      ) : (
        <ul className="space-y-3">
          {patterns.map((p) => {
            const isSelected = selected === p.misconception;
            const ex = exercises.find((e) => e.id === p.exampleAttempt.exerciseId);
            return (
              <li key={p.misconception}>
                <button
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => onSelect(isSelected ? null : p.misconception)}
                  className={cn(
                    "w-full rounded-xl border bg-card p-4 text-left transition-colors hover:bg-muted/60",
                    "focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
                    isSelected && "border-foreground/40 bg-muted",
                  )}
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-medium">{humanize(p.misconception)}</span>
                    <span className="text-sm whitespace-nowrap text-muted-foreground">
                      {p.studentIds.length} {p.studentIds.length === 1 ? "student" : "students"} ·{" "}
                      {p.count} {p.count === 1 ? "attempt" : "attempts"}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {humanize(p.concept)} · {p.studentIds.map((id) => names.get(id) ?? id).join(", ")}
                  </p>
                  <figure className="mt-3">
                    <figcaption className="text-xs text-muted-foreground">
                      Example: {names.get(p.exampleAttempt.studentId) ?? "A student"}
                      {ex ? ` on “${ex.title}”` : ""}
                    </figcaption>
                    <pre className="mt-1 overflow-x-auto rounded-md bg-muted px-3 py-2 font-mono text-xs leading-relaxed">
                      {describeAnswer(p.exampleAttempt, ex)}
                    </pre>
                  </figure>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
