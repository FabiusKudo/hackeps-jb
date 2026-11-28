import type { StudentSummary } from "@/lib/types";

// Headline numbers for the teacher: how many joined, how many have solved something, who is stuck now.
export function ClassCounters({ students, exerciseCount }: { students: StudentSummary[]; exerciseCount: number }) {
  const joined = students.length;
  const solved = students.filter((s) => s.correct > 0).length;
  const stuck = students.filter((s) => s.status === "support").length;
  const totalAttempts = students.reduce((n, s) => n + s.attempts, 0);

  const items = [
    { label: "Joined", value: joined, hint: exerciseCount ? `${exerciseCount} exercises in this session` : undefined },
    { label: "Solved at least one", value: solved, hint: joined ? `of ${joined}` : undefined },
    { label: "Stuck now", value: stuck, hint: "may need you", tone: stuck > 0 ? "text-amber-700" : "" },
    { label: "Attempts", value: totalAttempts },
  ];

  return (
    <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4" aria-label="Class summary">
      {items.map((i) => (
        <div key={i.label} className="rounded-xl border bg-card p-4">
          <dt className="text-sm text-muted-foreground">{i.label}</dt>
          <dd className={`text-3xl font-semibold tabular-nums ${i.tone ?? ""}`}>{i.value}</dd>
          {i.hint && <p className="text-xs text-muted-foreground">{i.hint}</p>}
        </div>
      ))}
    </dl>
  );
}
