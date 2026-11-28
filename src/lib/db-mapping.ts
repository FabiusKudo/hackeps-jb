// Pure snake_case <-> camelCase mapping for DB rows. No secrets here, so scripts can import it.
import type { Attempt, Exercise, ExerciseKind, StudentDiagnosis } from "@/lib/types";

export interface ExerciseRow {
  id: string;
  kind: ExerciseKind;
  title: string;
  concept: string;
  language: Exercise["language"];
  lines: string[];
  bug_line: number | null;
  expected_output: string | null;
}

export interface AttemptRow {
  id: string;
  exercise_id: string;
  student_id: string;
  session_code: string;
  answer: unknown;
  correct: boolean;
  hints_used: number;
  misconception: string | null;
  created_at: string;
}

export const EXERCISE_COLUMNS = "id, kind, title, concept, language, lines, bug_line, expected_output";
export const ATTEMPT_COLUMNS =
  "id, exercise_id, student_id, session_code, answer, correct, hints_used, misconception, created_at";

export function exerciseFromRow(r: ExerciseRow): Exercise {
  const e: Exercise = {
    id: r.id,
    kind: r.kind,
    title: r.title,
    concept: r.concept,
    language: r.language,
    lines: r.lines,
  };
  if (r.bug_line !== null) e.bugLine = r.bug_line;
  if (r.expected_output !== null) e.expectedOutput = r.expected_output;
  return e;
}

export function exerciseToRow(e: Exercise): ExerciseRow {
  return {
    id: e.id,
    kind: e.kind,
    title: e.title,
    concept: e.concept,
    language: e.language,
    lines: e.lines,
    bug_line: e.bugLine ?? null,
    expected_output: e.expectedOutput ?? null,
  };
}

export function attemptFromRow(r: AttemptRow): Attempt {
  const a: Attempt = {
    id: r.id,
    exerciseId: r.exercise_id,
    studentId: r.student_id,
    sessionCode: r.session_code,
    answer: r.answer,
    correct: r.correct,
    hintsUsed: r.hints_used,
    // Normalize Postgres "+00:00" to ISO "Z" so it matches mocks and sorts with localeCompare.
    createdAt: new Date(r.created_at).toISOString(),
  };
  if (r.misconception !== null) a.misconception = r.misconception;
  return a;
}

export function attemptToRow(a: Attempt): AttemptRow {
  return {
    id: a.id,
    exercise_id: a.exerciseId,
    student_id: a.studentId,
    session_code: a.sessionCode,
    answer: a.answer,
    correct: a.correct,
    hints_used: a.hintsUsed,
    misconception: a.misconception ?? null,
    created_at: a.createdAt,
  };
}

// ── sessions / students / hints / diagnoses (migration 20261128190000) ──

export interface StudentRow {
  id: string;
  session_code: string;
  name: string;
}

export interface HintRow {
  session_code: string;
  student_id: string;
  exercise_id: string;
  level: number;
  text: string;
  created_at: string;
}

export interface DiagnosisRow {
  session_code: string;
  student_id: string;
  hypothesis: string;
  evidence: string[];
  confidence: StudentDiagnosis["confidence"];
  needs: StudentDiagnosis["needs"];
  updated_at: string;
}

export const STUDENT_COLUMNS = "id, session_code, name";
export const HINT_COLUMNS = "session_code, student_id, exercise_id, level, text, created_at";
export const DIAGNOSIS_COLUMNS = "session_code, student_id, hypothesis, evidence, confidence, needs, updated_at";

export function diagnosisFromRow(r: DiagnosisRow): StudentDiagnosis {
  return {
    studentId: r.student_id,
    sessionCode: r.session_code,
    hypothesis: r.hypothesis,
    evidence: r.evidence,
    confidence: r.confidence,
    needs: r.needs,
    updatedAt: new Date(r.updated_at).toISOString(),
  };
}

export function diagnosisToRow(d: StudentDiagnosis): DiagnosisRow {
  return {
    session_code: d.sessionCode,
    student_id: d.studentId,
    hypothesis: d.hypothesis,
    evidence: d.evidence,
    confidence: d.confidence,
    needs: d.needs,
    updated_at: d.updatedAt,
  };
}
