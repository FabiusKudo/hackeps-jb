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

// ── Teacher dashboard ────────────────────────────────────────────────────────

// on_track = progressing fine · support = stuck, needs the teacher · challenge = ready for harder work
export type StudentStatus = "on_track" | "support" | "challenge";

export interface StudentDiagnosis {
  studentId: string;
  name: string;
  sessionCode: string;
  status: StudentStatus;
  reason: string; // one short sentence the teacher can read at a glance
  attempts: number;
  correct: number;
  hintsUsed: number;
  currentMisconception?: string; // latest unresolved misconception, if any
  updatedAt: string;
}

export interface ClassPattern {
  misconception: string; // e.g. "off_by_one"
  concept: string; // concept of the exercise(s) where it appeared
  count: number; // number of attempts tagged with it
  studentIds: string[];
  exampleAttempt: Attempt;
}

export type TeacherOptionKind = "reexplain" | "small_group" | "assign_exercise" | "extension";

// Proposed by the AI; only the teacher changes `status`. Never auto-applied.
export type TeacherOptionStatus = "proposed" | "accepted" | "dismissed";

export interface TeacherOption {
  id: string;
  sessionCode: string;
  kind: TeacherOptionKind;
  title: string;
  body: string;
  misconception?: string;
  targetStudentIds: string[];
  status: TeacherOptionStatus;
  editedByTeacher: boolean;
  decidedAt?: string;
}

export interface DashboardSnapshot {
  sessionCode: string;
  diagnoses: StudentDiagnosis[];
  patterns: ClassPattern[];
  options: TeacherOption[];
  generatedAt: string;
}
