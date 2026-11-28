// SHARED CONTRACT — change only via a PR the team sees (announce in team chat).

export type ExerciseKind = "parsons" | "find_bug" | "predict_output";

export interface Exercise {
  id: string;
  kind: ExerciseKind;
  title: string;
  concept: string; // e.g. "loops", "equality"
  language: "python" | "javascript";
  lines: string[]; // parsons: correct order; find_bug/predict: the code
  bugLine?: number; // find_bug — 0-based index into `lines`
  expectedOutput?: string; // predict_output
}

export interface Attempt {
  id: string;
  exerciseId: string;
  studentId: string;
  sessionCode: string;
  answer: unknown;
  correct: boolean;
  hintsUsed: number;
  misconception?: string; // set by /api/classify, e.g. "off_by_one", "assign_vs_compare"
  createdAt: string;
}

export interface Hint {
  level: 1 | 2 | 3; // 1 = vague question, 3 = strong nudge, never the answer
  text: string;
}
