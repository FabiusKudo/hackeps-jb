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
