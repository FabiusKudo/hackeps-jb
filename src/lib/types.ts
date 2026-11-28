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
  id: string; // stable across refreshes, so teacher decisions stick to it
  title: string;
  rationale: string;
  kind: "reframe" | "warmup_exercise" | "pairing" | "check_in";
  targetStudentIds?: string[];
}

// A class session students join with a short code (e.g. "DEMO42").
export interface Session {
  code: string;
  title?: string; // e.g. "Python 1 · Loops & lists" (nullable column)
  exerciseIds: string[]; // ordered; what students play in this session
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
  currentExerciseId?: string; // exercise of the latest attempt
  updatedAt: string; // last activity (latest attempt or diagnosis)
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
  diagnoses: StudentSummary[]; // one card per student (name kept for compatibility)
  patterns: PatternSummary[]; // deterministic grouping of tagged attempts
  options: DashboardOption[]; // AI proposals merged with teacher decisions
  generatedAt: string;
  session: Session | null; // null if the code is unknown
  recentAttempts: Attempt[]; // newest first, max 50
  insights: SessionInsights | null; // cached AI output; null until the first refresh
}

// Contract name for what GET /api/dashboard returns.
export type DashboardPayload = DashboardSnapshot;

// ── AI insights cache ────────────────────────────────────────────────────────

// Cached output of refreshInsights() for one session. The dashboard reads this; it never calls OpenAI.
export interface SessionInsights {
  sessionCode: string;
  patterns: ClassPattern[];
  options: TeacherOption[]; // each with a stable `id`
  diagnoses: StudentDiagnosis[]; // latest per student
  basedOnAttemptCount: number; // attempt count when computed (throttle key)
  updatedAt: string;
}

// A teacher's persisted decision on one option (row of option_decisions). AI memory reads these:
// dismissed options are not re-suggested, accepted ones are built on.
export interface OptionDecisionRecord {
  sessionCode: string;
  optionId: string;
  status: "accepted" | "dismissed";
  title: string; // final text (teacher may have edited it)
  body: string;
  editedByTeacher: boolean;
  decidedAt: string;
}
