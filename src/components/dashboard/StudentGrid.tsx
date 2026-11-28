import type { StudentSummary, StudentStatus } from "@/lib/types";
import { cn } from "@/lib/utils";
import { humanize, STATUS_META } from "./format";

const ORDER: StudentStatus[] = ["support", "on_track", "challenge"];

export function StudentGrid({
  diagnoses,
  highlighted,
  onOpen,
}: {
  diagnoses: StudentSummary[];
  highlighted: Set<string> | null;
  onOpen?: (studentId: string) => void;
}) {
  const sorted = [...diagnoses].sort(
    (a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status) || a.name.localeCompare(b.name),
  );
  const counts = ORDER.map((s) => [s, diagnoses.filter((d) => d.status === s).length] as const);

  return (
    <section aria-labelledby="students-heading" className="space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="students-heading" className="text-lg font-semibold">
          Students
        </h2>
        <ul className="flex flex-wrap gap-3 text-sm text-muted-foreground">
          {counts.map(([s, n]) => (
            <li key={s} className="flex items-center gap-1.5">
              <span className={cn("size-2 rounded-full", STATUS_META[s].dot)} />
              {STATUS_META[s].label}: <span className="font-medium text-foreground">{n}</span>
            </li>
          ))}
        </ul>
      </div>

      {sorted.length === 0 ? (
        <p className="text-sm text-muted-foreground">No students have joined yet.</p>
      ) : (
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {sorted.map((d) => {
            const meta = STATUS_META[d.status];
            const dimmed = highlighted !== null && !highlighted.has(d.studentId);
            return (
              <li
                key={d.studentId}
                className={cn(
                  "rounded-xl border p-4 transition-opacity",
                  meta.card,
                  dimmed && "opacity-35",
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <button type="button" onClick={() => onOpen?.(d.studentId)} className="rounded font-medium underline-offset-2 hover:underline focus-visible:outline-2" aria-label={`Open details for ${d.name}`}>{d.name}</button>
                  <span className={cn("rounded-full px-2 py-0.5 text-xs font-medium", meta.chip)}>
                    {meta.label}
                  </span>
                </div>
                <p className="mt-2 text-sm">{d.reason}</p>
                <dl className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                  <div>
                    <dt className="inline">Correct </dt>
                    <dd className="inline font-medium text-foreground">
                      {d.correct}/{d.attempts}
                    </dd>
                  </div>
                  <div>
                    <dt className="inline">Hints </dt>
                    <dd className="inline font-medium text-foreground">{d.hintsUsed}</dd>
                  </div>
                  {d.currentMisconception && (
                    <div>
                      <dt className="sr-only">Current misconception</dt>
                      <dd className="inline">{humanize(d.currentMisconception)}</dd>
                    </div>
                  )}
                </dl>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
