// Data access, backed by Supabase (secret key, server-only). Signatures match the former mock version.
import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Attempt, Exercise } from "@/lib/types";
import {
  ATTEMPT_COLUMNS,
  EXERCISE_COLUMNS,
  attemptFromRow,
  exerciseFromRow,
  type AttemptRow,
  type ExerciseRow,
} from "@/lib/db-mapping";
import { mockStudents } from "@/mocks";

export type Student = { id: string; name: string };

let client: SupabaseClient | undefined;

function db(): SupabaseClient {
  if (client) return client;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) throw new Error("db: NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY must be set");
  client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  return client;
}

function fail(op: string, error: { message: string }): never {
  throw new Error(`db.${op}: ${error.message}`);
}

// No students table yet: ids come from attempts, names from the mock roster (fallback: the id).
export async function getStudents(sessionCode: string): Promise<Student[]> {
  const { data, error } = await db().from("attempts").select("student_id").eq("session_code", sessionCode);
  if (error) fail("getStudents", error);
  const ids = [...new Set((data as { student_id: string }[]).map((r) => r.student_id))];
  const names = new Map(mockStudents.map((s) => [s.id, s.name]));
  return ids.map((id) => ({ id, name: names.get(id) ?? id }));
}

export async function getExercises(): Promise<Exercise[]> {
  const { data, error } = await db().from("exercises").select(EXERCISE_COLUMNS).order("id");
  if (error) fail("getExercises", error);
  return (data as ExerciseRow[]).map(exerciseFromRow);
}

export async function getExercise(id: string): Promise<Exercise | undefined> {
  const { data, error } = await db().from("exercises").select(EXERCISE_COLUMNS).eq("id", id).maybeSingle();
  if (error) fail("getExercise", error);
  return data ? exerciseFromRow(data as ExerciseRow) : undefined;
}

export async function getAttempts(sessionCode: string): Promise<Attempt[]> {
  const { data, error } = await db()
    .from("attempts")
    .select(ATTEMPT_COLUMNS)
    .eq("session_code", sessionCode)
    .order("created_at");
  if (error) fail("getAttempts", error);
  return (data as AttemptRow[]).map(attemptFromRow);
}

// Full history for one student, oldest first.
export async function getStudentAttempts(sessionCode: string, studentId: string): Promise<Attempt[]> {
  const { data, error } = await db()
    .from("attempts")
    .select(ATTEMPT_COLUMNS)
    .eq("session_code", sessionCode)
    .eq("student_id", studentId)
    .order("created_at", { ascending: true });
  if (error) fail("getStudentAttempts", error);
  return (data as AttemptRow[]).map(attemptFromRow);
}
