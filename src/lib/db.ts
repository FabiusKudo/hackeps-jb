// Data access. Backed by src/mocks for now; swap to Supabase behind these same signatures.
import type {
  Attempt,
  DashboardOption,
  DashboardSnapshot,
  Exercise,
  Hint,
  PatternSummary,
  StudentDiagnosis,
  StudentSummary,
} from "@/lib/types";
import {
  mockAttempts,
  mockDashboardOptions,
  mockDiagnoses,
  mockExercises,
  mockStudents,
} from "@/mocks";

// ---- Mutable mock store (in-memory, per server process; resets on restart) ----
// Kept on globalThis so every route bundle (and dev hot reload) shares one instance.
export type HintEvent = Hint & {
  sessionCode: string;
  studentId: string;
  exerciseId: string;
  createdAt: string;
};

type Store = {
  hintSeed: Map<string, number>; // hints used before this server started (from mock attempts)
  hints: HintEvent[];
  diagnoses: Map<string, StudentDiagnosis>; // latest per session|student
  attempts: Attempt[]; // submitted since server start (on top of mockAttempts)
  studentNames: Map<string, string>; // studentId -> display name, for students who joined live
};

const key = (...parts: string[]) => parts.join("|");

function seedStore(): Store {
  const hintSeed = new Map<string, number>();
  for (const a of mockAttempts) {
    const k = key(a.sessionCode, a.studentId, a.exerciseId);
    hintSeed.set(k, Math.max(hintSeed.get(k) ?? 0, a.hintsUsed));
  }
  const diagnoses = new Map(mockDiagnoses.map((d) => [key(d.sessionCode, d.studentId), d]));
  return { hintSeed, hints: [], diagnoses, attempts: [], studentNames: new Map() };
}

const g = globalThis as typeof globalThis & { __mockStore?: Store };
const store = (g.__mockStore ??= seedStore());

export type Student = { id: string; name: string };

const allAttempts = () => [...mockAttempts, ...store.attempts];

// Everyone active in the session: anyone with an attempt or a hint.
export async function getStudents(sessionCode: string): Promise<Student[]> {
  const ids = new Set([
    ...allAttempts().filter((a) => a.sessionCode === sessionCode).map((a) => a.studentId),
    ...store.hints.filter((h) => h.sessionCode === sessionCode).map((h) => h.studentId),
  ]);
  return [...ids].map((id) => ({
    id,
    name: mockStudents.find((s) => s.id === id)?.name ?? store.studentNames.get(id) ?? id,
  }));
}

export async function getExercises(): Promise<Exercise[]> {
  return mockExercises;
}

export async function getExercise(id: string): Promise<Exercise | undefined> {
  return mockExercises.find((e) => e.id === id);
}

export async function getAttempts(sessionCode: string): Promise<Attempt[]> {
  return allAttempts().filter((a) => a.sessionCode === sessionCode);
}

// Full history for one student, oldest first.
export async function getStudentAttempts(sessionCode: string, studentId: string): Promise<Attempt[]> {
  return allAttempts()
    .filter((a) => a.sessionCode === sessionCode && a.studentId === studentId)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

// Server-only: called from /api/attempts (mock store; swap to a Supabase insert later).
export async function submitAttempt(
  attempt: Omit<Attempt, "id" | "createdAt">,
  studentName?: string,
): Promise<Attempt> {
  const saved: Attempt = {
    ...attempt,
    id: `att-new-${crypto.randomUUID()}`,
    createdAt: new Date().toISOString(),
  };
  store.attempts.push(saved);
  if (studentName) store.studentNames.set(attempt.studentId, studentName);
  return saved;
}

// ---- Teacher dashboard (view models; mock) ----

// One card per active student, computed from live attempts, the hint store and the latest diagnosis.
export async function getStudentSummaries(sessionCode: string): Promise<StudentSummary[]> {
  const students = await getStudents(sessionCode);
  return Promise.all(
    students.map(async (s) =>
      summarizeStudent(
        s,
        sessionCode,
        await getStudentAttempts(sessionCode, s.id),
        totalHintsUsed(sessionCode, s.id),
        await getLatestDiagnosis(sessionCode, s.id),
      ),
    ),
  );
}

function totalHintsUsed(sessionCode: string, studentId: string): number {
  const prefix = key(sessionCode, studentId, "");
  let seeded = 0;
  for (const [k, n] of store.hintSeed) if (k.startsWith(prefix)) seeded += n;
  return seeded + store.hints.filter((h) => h.sessionCode === sessionCode && h.studentId === studentId).length;
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

function summarizeStudent(
  student: Student,
  sessionCode: string,
  attempts: Attempt[], // oldest first
  hintsUsed: number,
  diagnosis: StudentDiagnosis | undefined,
): StudentSummary {
  const correct = attempts.filter((a) => a.correct).length;
  const latest = attempts.at(-1);
  const title = (a: Attempt) => mockExercises.find((e) => e.id === a.exerciseId)?.title ?? a.exerciseId;

  // Latest tagged mistake that the student hasn't fixed since (no later correct attempt on that exercise).
  const solvedLater = (a: Attempt) =>
    attempts.some((b) => b.exerciseId === a.exerciseId && b.correct && b.createdAt > a.createdAt);
  const currentMisconception = [...attempts].reverse().find((a) => !a.correct && a.misconception && !solvedLater(a))
    ?.misconception;

  let wrongStreak = 0;
  for (let i = attempts.length - 1; i >= 0 && !attempts[i].correct; i--) wrongStreak++;

  // A diagnosis is only trusted if no attempt came in after it; otherwise fall back to the live heuristic.
  const freshDiagnosis = diagnosis && (!latest || diagnosis.updatedAt >= latest.createdAt) ? diagnosis : undefined;

  let status: StudentSummary["status"];
  let reason: string;
  if (freshDiagnosis) {
    status = freshDiagnosis.needs;
    reason = freshDiagnosis.hypothesis;
  } else if (!latest) {
    status = "on_track";
    reason = hintsUsed ? `Asked for ${plural(hintsUsed, "hint")}, no answer submitted yet.` : "Joined, no answers yet.";
  } else if (wrongStreak >= 2 || (!latest.correct && hintsUsed >= 3)) {
    status = "support";
    reason = `${plural(wrongStreak, "wrong answer")} in a row on "${title(latest)}" after ${plural(hintsUsed, "hint")}.`;
  } else if (correct === attempts.length && hintsUsed <= 1) {
    status = "challenge";
    reason = `${correct}/${attempts.length} correct with ${plural(hintsUsed, "hint")}. Ready for something harder.`;
  } else {
    status = "on_track";
    reason = latest.correct ? `Solved "${title(latest)}".` : `Working on "${title(latest)}".`;
  }

  const times = [latest?.createdAt, diagnosis?.updatedAt].filter((t): t is string => Boolean(t)).sort();
  return {
    studentId: student.id,
    name: student.name,
    sessionCode,
    status,
    reason,
    attempts: attempts.length,
    correct,
    hintsUsed,
    ...(currentMisconception ? { currentMisconception } : {}),
    updatedAt: times.at(-1) ?? new Date().toISOString(),
  };
}

// Groups tagged attempts by misconception, most common first.
export async function getPatternSummaries(sessionCode: string): Promise<PatternSummary[]> {
  const attempts = await getAttempts(sessionCode);
  const byTag = new Map<string, Attempt[]>();
  for (const a of attempts) {
    if (!a.misconception) continue;
    byTag.set(a.misconception, [...(byTag.get(a.misconception) ?? []), a]);
  }
  return [...byTag.entries()]
    .map(([misconception, list]) => ({
      misconception,
      concept: mockExercises.find((e) => e.id === list[0].exerciseId)?.concept ?? "unknown",
      count: list.length,
      studentIds: [...new Set(list.map((a) => a.studentId))],
      exampleAttempt: list[list.length - 1], // most recent
    }))
    .sort((x, y) => y.studentIds.length - x.studentIds.length || y.count - x.count);
}

// In-memory teacher decisions (mock only). Kept on globalThis so dev hot-reload doesn't wipe them.
type Decision = Pick<DashboardOption, "status" | "title" | "body" | "editedByTeacher" | "decidedAt">;
const gDecisions = globalThis as typeof globalThis & { __optionDecisions?: Map<string, Decision> };
const decisions = (gDecisions.__optionDecisions ??= new Map<string, Decision>());

export async function getDashboardOptions(sessionCode: string): Promise<DashboardOption[]> {
  return mockDashboardOptions
    .filter((o) => o.sessionCode === sessionCode)
    .map((o) => ({ ...o, ...decisions.get(o.id) }));
}

export type OptionDecision =
  | { action: "accept"; title?: string; body?: string }
  | { action: "dismiss" }
  | { action: "reset" };

// The only way an option changes state: an explicit teacher action.
export async function decideOption(
  sessionCode: string,
  optionId: string,
  decision: OptionDecision,
): Promise<DashboardOption | undefined> {
  const current = (await getDashboardOptions(sessionCode)).find((o) => o.id === optionId);
  if (!current) return undefined;
  if (decision.action === "reset") {
    decisions.delete(optionId);
    return mockDashboardOptions.find((o) => o.id === optionId);
  }
  const title = decision.action === "accept" ? (decision.title ?? current.title) : current.title;
  const body = decision.action === "accept" ? (decision.body ?? current.body) : current.body;
  const original = mockDashboardOptions.find((o) => o.id === optionId)!;
  const next: Decision = {
    status: decision.action === "accept" ? "accepted" : "dismissed",
    title,
    body,
    editedByTeacher: title !== original.title || body !== original.body,
    decidedAt: new Date().toISOString(),
  };
  decisions.set(optionId, next);
  return { ...current, ...next };
}

export async function getDashboard(sessionCode: string): Promise<DashboardSnapshot> {
  const [diagnoses, patterns, options] = await Promise.all([
    getStudentSummaries(sessionCode),
    getPatternSummaries(sessionCode),
    getDashboardOptions(sessionCode),
  ]);
  return { sessionCode, diagnoses, patterns, options, generatedAt: new Date().toISOString() };
}

// ---- Hints ----

// Hints given to this student on this exercise, oldest first (only those recorded since server start).
export async function getHintEvents(sessionCode: string, studentId: string, exerciseId: string): Promise<HintEvent[]> {
  return store.hints.filter(
    (h) => h.sessionCode === sessionCode && h.studentId === studentId && h.exerciseId === exerciseId,
  );
}

// Total hints used by this student on this exercise (what attempts/dashboard show as hintsUsed).
export async function getHintsUsed(sessionCode: string, studentId: string, exerciseId: string): Promise<number> {
  const seeded = store.hintSeed.get(key(sessionCode, studentId, exerciseId)) ?? 0;
  return seeded + (await getHintEvents(sessionCode, studentId, exerciseId)).length;
}

// Records a delivered hint; returns the new hintsUsed total.
export async function recordHint(event: Omit<HintEvent, "createdAt">): Promise<number> {
  store.hints.push({ ...event, createdAt: new Date().toISOString() });
  return getHintsUsed(event.sessionCode, event.studentId, event.exerciseId);
}

// ---- Diagnoses ----

export async function getLatestDiagnosis(sessionCode: string, studentId: string): Promise<StudentDiagnosis | undefined> {
  return store.diagnoses.get(key(sessionCode, studentId));
}

export async function saveDiagnosis(diagnosis: StudentDiagnosis): Promise<void> {
  store.diagnoses.set(key(diagnosis.sessionCode, diagnosis.studentId), diagnosis);
}
