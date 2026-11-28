// Data access. Backed by src/mocks for now; swap to Supabase behind these same signatures.
import type {
  Attempt,
  ClassPattern,
  DashboardSnapshot,
  Exercise,
  StudentDiagnosis,
  TeacherOption,
} from "@/lib/types";
import { mockAttempts, mockDiagnoses, mockExercises, mockOptions } from "@/mocks";

export async function getExercises(): Promise<Exercise[]> {
  return mockExercises;
}

export async function getExercise(id: string): Promise<Exercise | undefined> {
  return mockExercises.find((e) => e.id === id);
}

export async function getAttempts(sessionCode: string): Promise<Attempt[]> {
  return mockAttempts.filter((a) => a.sessionCode === sessionCode);
}

export async function getDiagnoses(sessionCode: string): Promise<StudentDiagnosis[]> {
  return mockDiagnoses.filter((d) => d.sessionCode === sessionCode);
}

// Groups tagged attempts by misconception, most common first.
export async function getClassPatterns(sessionCode: string): Promise<ClassPattern[]> {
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
type Decision = Pick<TeacherOption, "status" | "title" | "body" | "editedByTeacher" | "decidedAt">;
const g = globalThis as typeof globalThis & { __optionDecisions?: Map<string, Decision> };
const decisions = (g.__optionDecisions ??= new Map<string, Decision>());

export async function getTeacherOptions(sessionCode: string): Promise<TeacherOption[]> {
  return mockOptions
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
): Promise<TeacherOption | undefined> {
  const current = (await getTeacherOptions(sessionCode)).find((o) => o.id === optionId);
  if (!current) return undefined;
  if (decision.action === "reset") {
    decisions.delete(optionId);
    return mockOptions.find((o) => o.id === optionId);
  }
  const title = decision.action === "accept" ? (decision.title ?? current.title) : current.title;
  const body = decision.action === "accept" ? (decision.body ?? current.body) : current.body;
  const original = mockOptions.find((o) => o.id === optionId)!;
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
    getDiagnoses(sessionCode),
    getClassPatterns(sessionCode),
    getTeacherOptions(sessionCode),
  ]);
  return { sessionCode, diagnoses, patterns, options, generatedAt: new Date().toISOString() };
}
