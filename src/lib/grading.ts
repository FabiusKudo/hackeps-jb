// Server-side answer check. Answer shapes (see src/mocks/attempts.ts):
//   parsons: number[] (indices into lines) · find_bug: { line } (0-based) · predict_output: { output }
import type { Exercise } from "@/lib/types";

const normalizeOutput = (s: string) =>
  s.replace(/\r\n/g, "\n").split("\n").map((l) => l.trimEnd()).join("\n").trim();

export function isCorrect(exercise: Exercise, answer: unknown): boolean {
  switch (exercise.kind) {
    case "parsons": {
      if (!Array.isArray(answer) || answer.length !== exercise.lines.length) return false;
      // Compare line text, so swapping two identical lines still counts as correct.
      return answer.every((i, pos) => exercise.lines[Number(i)] === exercise.lines[pos]);
    }
    case "find_bug": {
      const line = (answer as { line?: unknown } | null)?.line;
      return typeof line === "number" && line === exercise.bugLine;
    }
    case "predict_output": {
      const output = (answer as { output?: unknown } | null)?.output;
      return (
        typeof output === "string" &&
        exercise.expectedOutput !== undefined &&
        normalizeOutput(output) === normalizeOutput(exercise.expectedOutput)
      );
    }
  }
}

// Contract entry point (CONTRACTS.md). `detail` is a short, solution-free note for the student UI.
// STUB(owner: stream 1): detail not filled yet; find_bug `reason` / explanation fields are ignored.
export function gradeAttempt(exercise: Exercise, answer: unknown): { correct: boolean; detail?: string } {
  return { correct: isCorrect(exercise, answer) };
}
