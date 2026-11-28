import type { Attempt, Exercise, StudentStatus } from "@/lib/types";

// "copy_vs_reference" -> "Copy vs reference"
export function humanize(tag: string): string {
  const s = tag.replace(/_/g, " ");
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export const STATUS_META: Record<StudentStatus, { label: string; dot: string; card: string; chip: string }> = {
  support: {
    label: "Needs support",
    dot: "bg-amber-500",
    card: "border-amber-300 bg-amber-50",
    chip: "bg-amber-100 text-amber-900",
  },
  on_track: {
    label: "On track",
    dot: "bg-emerald-500",
    card: "border-border bg-card",
    chip: "bg-emerald-100 text-emerald-900",
  },
  challenge: {
    label: "Ready for a challenge",
    dot: "bg-sky-500",
    card: "border-sky-300 bg-sky-50",
    chip: "bg-sky-100 text-sky-900",
  },
};

// Human-readable rendering of an attempt's answer. Shapes per src/mocks/attempts.ts.
export function describeAnswer(attempt: Attempt, exercise: Exercise | undefined): string {
  const a = attempt.answer;
  if (!exercise) return JSON.stringify(a);
  if (exercise.kind === "parsons" && Array.isArray(a)) {
    return a.map((i) => exercise.lines[Number(i)] ?? "?").join("\n");
  }
  if (exercise.kind === "find_bug" && a && typeof a === "object" && "line" in a) {
    const line = Number((a as { line: unknown }).line);
    return `Picked line ${line + 1}:\n${exercise.lines[line] ?? "?"}`;
  }
  if (exercise.kind === "predict_output" && a && typeof a === "object" && "output" in a) {
    return `Predicted output:\n${String((a as { output: unknown }).output)}`;
  }
  return JSON.stringify(a);
}
