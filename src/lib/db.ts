// Data access. Backed by src/mocks for now; swap to Supabase behind these same signatures.
import type {
  Attempt,
  DashboardOption,
  DashboardSnapshot,
  Exercise,
  PatternSummary,
  StudentSummary,
} from "@/lib/types";
import { mockAttempts, mockDashboardOptions, mockExercises, mockStudents, mockStudentSummaries } from "@/mocks";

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

// ---- Teacher dashboard (view models; mock) ----

export async function getStudentSummaries(sessionCode: string): Promise<StudentSummary[]> {
  return mockStudentSummaries.filter((d) => d.sessionCode === sessionCode);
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
