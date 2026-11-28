// Contract entry points for the AI layer (CONTRACTS.md). Server-only.
// STUB(owner: stream 3): deterministic placeholders — no OpenAI calls yet. Stream 3 replaces the bodies,
// keeping the signatures.
import "server-only";
import {
  getAttemptCount,
  getAttempts,
  getExercises,
  getInsights,
  getLatestDiagnosis,
  getStudents,
  saveInsights,
} from "@/lib/db";
import type { Attempt, ClassPattern, Exercise, ExerciseKind, SessionInsights, StudentDiagnosis } from "@/lib/types";
import { mockExercises, mockSessionInsights, MOCK_SESSION_CODE } from "@/mocks";

export interface GenerateInput {
  concept: string;
  kind: ExerciseKind;
  baseExerciseId?: string;
  count: 1 | 2 | 3;
  language: "python";
}

// Tags a wrong attempt with a misconception. Correct attempts stay untagged.
// STUB(owner: stream 3): passes through an existing tag; no model call.
export async function classifyAttempt(
  attempt: Attempt,
  exercise: Exercise,
): Promise<{ misconception?: string; evidence?: string }> {
  void exercise;
  if (attempt.correct || !attempt.misconception) return {};
  return { misconception: attempt.misconception };
}

const REFRESH_MIN_MS = 30_000;

// Throttled: returns the cache unless the attempt count changed AND >=30s passed (or force).
// STUB(owner: stream 3): DEMO42 → fixture; otherwise groups tagged attempts, no options, stored diagnoses.
export async function refreshInsights(sessionCode: string, opts?: { force?: boolean }): Promise<SessionInsights> {
  const code = sessionCode.toUpperCase();
  const [cached, count] = await Promise.all([getInsights(code), getAttemptCount(code)]);
  if (cached && !opts?.force) {
    const fresh = cached.basedOnAttemptCount === count;
    const recent = Date.now() - Date.parse(cached.updatedAt) < REFRESH_MIN_MS;
    if (fresh || recent) return cached;
  }

  let insights: SessionInsights;
  if (code === MOCK_SESSION_CODE && count === mockSessionInsights.basedOnAttemptCount) {
    insights = { ...mockSessionInsights, updatedAt: new Date().toISOString() };
  } else {
    const [attempts, students, exercises] = await Promise.all([getAttempts(code), getStudents(code), getExercises()]);
    const diagnoses = (await Promise.all(students.map((s) => getLatestDiagnosis(code, s.id)))).filter(
      (d): d is StudentDiagnosis => Boolean(d),
    );
    insights = {
      sessionCode: code,
      patterns: groupTagged(code, attempts, exercises),
      options: [],
      diagnoses,
      basedOnAttemptCount: count,
      updatedAt: new Date().toISOString(),
    };
  }
  await saveInsights(insights);
  return insights;
}

function groupTagged(sessionCode: string, attempts: Attempt[], exercises: Exercise[]): ClassPattern[] {
  const groups = new Map<string, Attempt[]>();
  for (const a of attempts) {
    if (a.correct || !a.misconception) continue;
    groups.set(a.misconception, [...(groups.get(a.misconception) ?? []), a]);
  }
  return [...groups.entries()].map(([misconception, list]) => ({
    sessionCode,
    misconception,
    concept: exercises.find((e) => e.id === list[0].exerciseId)?.concept ?? "unknown",
    studentIds: [...new Set(list.map((a) => a.studentId))],
    exampleAttemptIds: list.slice(0, 3).map((a) => a.id),
  }));
}

// Drafts only — the teacher reviews/edits each before it is saved to a session.
// STUB(owner: stream 3): copies of mock exercises of the requested kind.
export async function generateExercises(input: GenerateInput): Promise<Exercise[]> {
  const base = mockExercises.find((e) => e.id === input.baseExerciseId) ?? mockExercises.find((e) => e.kind === input.kind);
  if (!base) return [];
  return Array.from({ length: input.count }, (_, i) => ({
    ...base,
    id: `draft-${base.id}-${Date.now().toString(36)}-${i + 1}`,
    title: `${base.title} (draft ${i + 1})`,
    concept: input.concept,
  }));
}
