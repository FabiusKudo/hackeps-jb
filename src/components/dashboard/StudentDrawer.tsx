"use client";

import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import type { Attempt, Exercise, StudentDiagnosis, StudentSummary } from "@/lib/types";
import { cn } from "@/lib/utils";
import { describeAnswer, humanize, STATUS_META } from "./format";

const CONFIDENCE: Record<StudentDiagnosis["confidence"], string> = {
  low: "low confidence",
  medium: "medium confidence",
  high: "high confidence",
};

// Side panel for one student: AI read ("possible" wording, with evidence) + attempt timeline.
export function StudentDrawer({
  student,
  attempts,
  diagnosis,
  exercises,
  onClose,
}: {
  student: StudentSummary;
  attempts: Attempt[]; // any order; this student's only
  diagnosis: StudentDiagnosis | undefined;
  exercises: Exercise[];
  onClose: () => void;
}) {
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const byId = new Map(exercises.map((e) => [e.id, e]));
  const timeline = [...attempts].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const attemptNo = new Map(timeline.map((a, i) => [a.id, i + 1]));
  const meta = STATUS_META[student.status];

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-black/30" onClick={onClose}>
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="drawer-title"
        onClick={(e) => e.stopPropagation()}
        className="h-full w-full max-w-md space-y-5 overflow-y-auto bg-background p-5 shadow-xl"
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 id="drawer-title" className="text-xl font-semibold">
              {student.name}
            </h2>
            <span className={cn("mt-1 inline-block rounded-full px-2 py-0.5 text-xs font-medium", meta.chip)}>
              {meta.label}
            </span>
          </div>
          <Button ref={closeRef} variant="outline" size="sm" onClick={onClose}>
            Close
          </Button>
        </div>

        <section aria-labelledby="diag-h" className="space-y-2 rounded-xl border p-4">
          <h3 id="diag-h" className="text-sm font-semibold">
            Possible explanation (AI)
          </h3>
          {diagnosis ? (
            <>
              <p className="text-sm">
                This student <em>may</em> be: {diagnosis.hypothesis}
              </p>
              <p className="text-xs text-muted-foreground">
                {CONFIDENCE[diagnosis.confidence]} · a read of the attempts below, not a verdict
              </p>
              {diagnosis.evidence.length > 0 && (
                <ul className="space-y-1 text-xs">
                  {diagnosis.evidence.map((ev) => {
                    const n = attemptNo.get(ev);
                    return (
                      <li key={ev} className="rounded bg-muted px-2 py-1">
                        {n ? (
                          <a href={`#attempt-${ev}`} className="underline">
                            Attempt {n}
                          </a>
                        ) : (
                          ev
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </>
          ) : (
            <p className="text-sm text-muted-foreground">
              No AI read yet. {student.reason}
            </p>
          )}
        </section>

        <section aria-labelledby="tl-h" className="space-y-3">
          <h3 id="tl-h" className="text-sm font-semibold">
            Attempts ({timeline.length}) · {student.hintsUsed} hints used
          </h3>
          {timeline.length === 0 ? (
            <p className="text-sm text-muted-foreground">No attempts in the recent window.</p>
          ) : (
            <ol className="space-y-3">
              {timeline.map((a, i) => {
                const ex = byId.get(a.exerciseId);
                return (
                  <li
                    key={a.id}
                    id={`attempt-${a.id}`}
                    className={cn(
                      "rounded-lg border p-3 text-sm scroll-mt-4",
                      a.correct ? "border-emerald-300 bg-emerald-50" : "border-border",
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium">
                        {i + 1}. {ex?.title ?? a.exerciseId}
                      </span>
                      <span className="text-xs">{a.correct ? "Correct ✓" : "Incorrect"}</span>
                    </div>
                    <pre className="mt-2 overflow-x-auto whitespace-pre-wrap rounded bg-muted p-2 font-mono text-xs">
                      {describeAnswer(a, ex)}
                    </pre>
                    <p className="mt-2 text-xs text-muted-foreground">
                      Hints: {a.hintsUsed}
                      {a.misconception && <> · Tagged: {humanize(a.misconception)}</>} ·{" "}
                      <time dateTime={a.createdAt} suppressHydrationWarning>
                        {new Date(a.createdAt).toLocaleTimeString()}
                      </time>
                    </p>
                  </li>
                );
              })}
            </ol>
          )}
        </section>
      </aside>
    </div>
  );
}
