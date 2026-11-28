// Data access. Backed by src/mocks for now; swap to Supabase behind these same signatures.
import type { Attempt, Exercise } from "@/lib/types";
import { mockAttempts, mockExercises } from "@/mocks";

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
