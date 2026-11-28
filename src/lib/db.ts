// Data access. Backed by src/mocks for now; swap to Supabase behind these same signatures.
import type { Attempt, Exercise } from "@/lib/types";
import { mockAttempts, mockExercises, mockStudents } from "@/mocks";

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

// In-memory store for new attempts (mock); swap to Supabase insert later.
const _newAttempts: Attempt[] = [];

export async function submitAttempt(
  attempt: Omit<Attempt, "id" | "createdAt">,
): Promise<Attempt> {
  const saved: Attempt = {
    ...attempt,
    id: `att-new-${Date.now()}`,
    createdAt: new Date().toISOString(),
  };
  _newAttempts.push(saved);
  return saved;
}
