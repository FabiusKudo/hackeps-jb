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
export function gradeAttempt(exercise: Exercise, answer: unknown): { correct: boolean; detail?: string } {
  const correct = isCorrect(exercise, answer);
  if (correct) return { correct: true };

  switch (exercise.kind) {
    case "parsons": {
      if (!Array.isArray(answer)) return { correct: false, detail: "Unexpected answer format." };
      const firstWrong = (answer as number[]).findIndex(
        (idx, pos) => exercise.lines[Number(idx)] !== exercise.lines[pos],
      );
      if (firstWrong !== -1) {
        return {
          correct: false,
          detail: `Line ${firstWrong + 1} doesn't look right yet — think about what needs to happen at that step.`,
        };
      }
      return { correct: false, detail: "The order isn't quite right. Think about which step comes first." };
    }
    case "find_bug": {
      const line = (answer as { line?: unknown } | null)?.line;
      if (typeof line !== "number") return { correct: false, detail: "Tap a line to select it." };
      return {
        correct: false,
        detail: `Line ${line + 1} isn't where the bug is. Look carefully at what each line does.`,
      };
    }
    case "predict_output": {
      const output = (answer as { output?: unknown } | null)?.output;
      if (typeof output !== "string" || output.trim() === "") {
        return { correct: false, detail: "Type what you think the program will print." };
      }
      return {
        correct: false,
        detail: "That's not quite the output — trace through the code step by step.",
      };
    }
  }
}
