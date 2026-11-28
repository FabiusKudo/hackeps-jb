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

export interface StudentDiagnosis {
  studentId: string;
  sessionCode: string;
  hypothesis: string; // e.g. "treats = as comparison"
  evidence: string[]; // attempt ids / short quotes
  confidence: "low" | "medium" | "high";
  needs: "support" | "challenge" | "on_track";
  updatedAt: string;
}

export interface ClassPattern {
  sessionCode: string;
  misconception: string;
  concept: string;
  studentIds: string[];
  exampleAttemptIds: string[];
}

// Suggestions only — teacher decides.
export interface TeacherOption {
  title: string;
  rationale: string;
  kind: "reframe" | "warmup_exercise" | "pairing" | "check_in";
  targetStudentIds?: string[];
}

// A class session students join with a short code (e.g. "DEMO42").
export interface Session {
  code: string;
  title?: string; // e.g. "Python 1 · Loops & lists" (nullable column)
  createdAt: string;
}

// A student in one session. `id` is unique within its session.
export interface Student {
  id: string;
  sessionCode: string;
  name: string; // display name shown on the dashboard
  joinedAt: string; // students.created_at
}

// ── Teacher dashboard view types ─────────────────────────────────────────────
// Read models for the dashboard UI, derived from the contract types above.
// Named differently on purpose so they don't collide with StudentDiagnosis / ClassPattern / TeacherOption.

// on_track = progressing fine · support = stuck, needs the teacher · challenge = ready for harder work
export type StudentStatus = StudentDiagnosis["needs"];

export interface StudentSummary {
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

export interface PatternSummary {
  misconception: string; // e.g. "off_by_one"
  concept: string; // concept of the exercise(s) where it appeared
  count: number; // number of attempts tagged with it
  studentIds: string[];
  exampleAttempt: Attempt;
}

export type DashboardOptionKind = "reexplain" | "small_group" | "assign_exercise" | "extension";

// Proposed by the AI; only the teacher changes `status`. Never auto-applied.
export type TeacherOptionStatus = "proposed" | "accepted" | "dismissed";

export interface DashboardOption {
  id: string;
  sessionCode: string;
  kind: DashboardOptionKind;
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
  diagnoses: StudentSummary[];
  patterns: PatternSummary[];
  options: DashboardOption[];
  generatedAt: string;
}
