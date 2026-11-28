// Data access. Backed by src/mocks for now; swap to Supabase behind these same signatures.
import type { Attempt, Exercise, Hint, StudentDiagnosis } from "@/lib/types";
import { mockAttempts, mockDiagnoses, mockExercises, mockStudents } from "@/mocks";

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
};

const key = (...parts: string[]) => parts.join("|");

function seedStore(): Store {
  const hintSeed = new Map<string, number>();
  for (const a of mockAttempts) {
    const k = key(a.sessionCode, a.studentId, a.exerciseId);
    hintSeed.set(k, Math.max(hintSeed.get(k) ?? 0, a.hintsUsed));
  }
  const diagnoses = new Map(mockDiagnoses.map((d) => [key(d.sessionCode, d.studentId), d]));
  return { hintSeed, hints: [], diagnoses };
}

const g = globalThis as typeof globalThis & { __mockStore?: Store };
const store = (g.__mockStore ??= seedStore());

export type Student = { id: string; name: string };

export async function getStudents(sessionCode: string): Promise<Student[]> {
  const ids = new Set(mockAttempts.filter((a) => a.sessionCode === sessionCode).map((a) => a.studentId));
  return mockStudents.filter((s) => ids.has(s.id));
}

export async function getExercises(): Promise<Exercise[]> {
  return mockExercises;
}

export async function getExercise(id: string): Promise<Exercise | undefined> {
  return mockExercises.find((e) => e.id === id);
}

export async function getAttempts(sessionCode: string): Promise<Attempt[]> {
  return mockAttempts.filter((a) => a.sessionCode === sessionCode);
}

// Full history for one student, oldest first.
export async function getStudentAttempts(sessionCode: string, studentId: string): Promise<Attempt[]> {
  return mockAttempts
    .filter((a) => a.sessionCode === sessionCode && a.studentId === studentId)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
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
