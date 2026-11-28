// Data access, backed by Supabase (secret key, server-only). Signatures match the former mock version.
// If the Supabase env vars are missing (fresh local checkout), reads fall back to src/mocks and writes
// are not persisted — with a console warning — so local dev never breaks. No in-memory state: every
// serverless instance on Vercel must see the same data.
import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type {
  Attempt,
  DashboardOption,
  DashboardSnapshot,
  Exercise,
  Hint,
  OptionDecisionRecord,
  PatternSummary,
  Session,
  SessionInsights,
  StudentDiagnosis,
  StudentSummary,
  TeacherOption,
} from "@/lib/types";
import {
  ATTEMPT_COLUMNS,
  DIAGNOSIS_COLUMNS,
  EXERCISE_COLUMNS,
  HINT_COLUMNS,
  STUDENT_COLUMNS,
  attemptFromRow,
  diagnosisFromRow,
  diagnosisToRow,
  exerciseFromRow,
  exerciseToRow,
  type AttemptRow,
  type DiagnosisRow,
  type ExerciseRow,
  type HintRow,
  type StudentRow,
} from "@/lib/db-mapping";
import {
  mockAttempts,
  mockDashboardOptions,
  mockDiagnoses,
  mockExercises,
  mockSession,
  mockSessionInsights,
  mockStudents,
} from "@/mocks";

export type HintEvent = Hint & {
  sessionCode: string;
  studentId: string;
  exerciseId: string;
  createdAt: string;
};

export type Student = { id: string; name: string };

// ---- Client ----

let client: SupabaseClient | null | undefined;

// null = no Supabase configured → mock mode.
function db(): SupabaseClient | null {
  if (client !== undefined) return client;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) {
    console.warn(
      "[db] NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SECRET_KEY not set: using read-only mocks, writes are NOT saved.",
    );
    client = null;
    return client;
  }
  client = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    // Live data: never let Next's fetch cache serve a stale dashboard.
    global: { fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }) },
  });
  return client;
}

function fail(op: string, error: { message: string }): never {
  throw new Error(`db.${op}: ${error.message}`);
}

const key = (...parts: string[]) => parts.join("|");
const mockName = (id: string) => mockStudents.find((s) => s.id === id)?.name;

// ---- Students / sessions ----

// Everyone in the session: joined students, plus anyone with an attempt or a hint.
export async function getStudents(sessionCode: string): Promise<Student[]> {
  return (await loadSession(sessionCode)).students;
}

// Join flow: reuse the student row with the same (case-insensitive) name in this session, else create it.
// Returns undefined if the session doesn't exist.
export async function joinSession(sessionCode: string, name: string): Promise<Student | undefined> {
  const code = sessionCode.toUpperCase();
  const clean = name.trim();
  const sb = db();
  if (!sb) return { id: `stu-${clean.toLowerCase().replace(/\s+/g, "-")}-${code}`, name: clean };

  const session = await sb.from("sessions").select("code").eq("code", code).maybeSingle();
  if (session.error) fail("joinSession", session.error);
  if (!session.data) return undefined;

  const find = async () => {
    const { data, error } = await sb
      .from("students")
      .select(STUDENT_COLUMNS)
      .eq("session_code", code)
      .eq("name_key", clean.toLowerCase())
      .maybeSingle();
    if (error) fail("joinSession", error);
    return data as StudentRow | null;
  };

  const existing = await find();
  if (existing) return { id: existing.id, name: existing.name };

  const { data, error } = await sb
    .from("students")
    .insert({ session_code: code, name: clean })
    .select(STUDENT_COLUMNS)
    .single();
  if (error) {
    // Two tabs joined with the same name at once: the other insert won, use its row.
    const raced = error.code === "23505" ? await find() : null;
    if (raced) return { id: raced.id, name: raced.name };
    fail("joinSession", error);
  }
  const row = data as StudentRow;
  return { id: row.id, name: row.name };
}

// ---- Exercises ----

export async function getExercises(): Promise<Exercise[]> {
  const sb = db();
  if (!sb) return [...mockExercises, ...mem.exercises.values()];
  const { data, error } = await sb.from("exercises").select(EXERCISE_COLUMNS).order("id");
  if (error) fail("getExercises", error);
  return (data as ExerciseRow[]).map(exerciseFromRow);
}

export async function getExercise(id: string): Promise<Exercise | undefined> {
  const sb = db();
  if (!sb) return mockExercises.find((e) => e.id === id) ?? mem.exercises.get(id);
  const { data, error } = await sb.from("exercises").select(EXERCISE_COLUMNS).eq("id", id).maybeSingle();
  if (error) fail("getExercise", error);
  return data ? exerciseFromRow(data as ExerciseRow) : undefined;
}

// ---- Sessions (contract) ----

// Mock mode only (no Supabase env vars): sessions, approved exercises and insights live in memory.
// Also the fallback when migration 20261128200000 (insights table, sessions.exercise_ids) hasn't run yet.
// With Supabase configured and migrated, nothing here is used: every Vercel instance reads the same rows.
type Mem = {
  sessions: Map<string, Session>;
  exercises: Map<string, Exercise>;
  insights: Map<string, SessionInsights>;
};
const g = globalThis as typeof globalThis & { __stubMem?: Mem };
const mem: Mem = (g.__stubMem ??= { sessions: new Map(), exercises: new Map(), insights: new Map() });
// Mock mode only: teacher decisions per session (optionId → record), so accept/dismiss survives the next poll
// and refreshInsights() sees them as memory. With Supabase, option_decisions is the source of truth.
const gd = globalThis as typeof globalThis & { __stubDecisions?: Map<string, Map<string, OptionDecisionRecord>> };
const memDecisions = (gd.__stubDecisions ??= new Map());
function memDecisionsFor(code: string): Map<string, OptionDecisionRecord> {
  let m = memDecisions.get(code);
  if (!m) memDecisions.set(code, (m = new Map()));
  return m;
}

// Postgres / PostgREST "that table or column doesn't exist" → the newest migration hasn't been run.
const MISSING_SCHEMA = new Set(["42P01", "42703", "PGRST204", "PGRST205"]);
const warned = new Set<string>();
function isMissingSchema(op: string, error: { code?: string; message: string }): boolean {
  if (!error.code || !MISSING_SCHEMA.has(error.code)) return false;
  if (!warned.has(op)) {
    warned.add(op);
    console.warn(`[db] ${op}: ${error.message} — run supabase/migrations/20261128200000_*.sql. Using fallback.`);
  }
  return true;
}

const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O/1/I
const newCode = () => Array.from({ length: 6 }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join("");

type SessionRow = { code: string; title: string | null; created_at: string; exercise_ids?: string[] | null };

async function sessionFromRow(row: SessionRow): Promise<Session> {
  // Sessions without a stored list (created before the migration) play every library exercise.
  const exerciseIds = row.exercise_ids?.length
    ? row.exercise_ids
    : (mem.sessions.get(row.code)?.exerciseIds ?? (await getExercises()).map((e) => e.id));
  return {
    code: row.code,
    ...(row.title ? { title: row.title } : {}),
    exerciseIds,
    createdAt: new Date(row.created_at).toISOString(),
  };
}

export async function getSession(code: string): Promise<Session | null> {
  const c = code.trim().toUpperCase();
  const sb = db();
  if (!sb) return mem.sessions.get(c) ?? (c === mockSession.code ? mockSession : null);

  let res = await sb.from("sessions").select("code, title, created_at, exercise_ids").eq("code", c).maybeSingle();
  if (res.error && isMissingSchema("getSession", res.error)) {
    res = await sb.from("sessions").select("code, title, created_at").eq("code", c).maybeSingle();
  }
  if (res.error) fail("getSession", res.error);
  return res.data ? sessionFromRow(res.data as SessionRow) : null;
}

export async function createSession(input: { title: string; exerciseIds: string[] }): Promise<Session> {
  const sb = db();
  for (let tries = 0; tries < 5; tries++) {
    const session: Session = {
      code: newCode(),
      title: input.title,
      exerciseIds: input.exerciseIds,
      createdAt: new Date().toISOString(),
    };
    if (!sb) {
      if (mem.sessions.has(session.code)) continue;
      mem.sessions.set(session.code, session);
      return session;
    }
    const row = { code: session.code, title: session.title, created_at: session.createdAt };
    let { error } = await sb.from("sessions").insert({ ...row, exercise_ids: session.exerciseIds });
    if (error && isMissingSchema("createSession", error)) {
      ({ error } = await sb.from("sessions").insert(row));
      if (!error) mem.sessions.set(session.code, session); // best effort until the column exists
    }
    if (error?.code === "23505") continue; // join code already taken: draw another
    if (error) fail("createSession", error);
    return session;
  }
  throw new Error("db.createSession: could not find a free join code");
}

// Saves a teacher-approved exercise (e.g. an AI draft) and appends it to the session's list.
export async function addExerciseToSession(code: string, exercise: Exercise): Promise<Exercise> {
  const c = code.trim().toUpperCase();
  const before = await getSession(c); // effective list BEFORE the new exercise exists in the library
  const sb = db();
  if (!sb) {
    mem.exercises.set(exercise.id, exercise);
  } else {
    const { error } = await sb.from("exercises").upsert(exerciseToRow(exercise), { onConflict: "id" });
    if (error) fail("addExerciseToSession", error);
  }
  if (!before || before.exerciseIds.includes(exercise.id)) return exercise;

  const next: Session = { ...before, exerciseIds: [...before.exerciseIds, exercise.id] };
  if (!sb) {
    mem.sessions.set(c, next);
    return exercise;
  }
  const { error } = await sb.from("sessions").update({ exercise_ids: next.exerciseIds }).eq("code", c);
  if (error && isMissingSchema("addExerciseToSession", error)) mem.sessions.set(c, next);
  else if (error) fail("addExerciseToSession", error);
  return exercise;
}

// The session's exercises, in session order.
export async function getSessionExercises(code: string): Promise<Exercise[]> {
  const session = await getSession(code);
  if (!session) return [];
  const all = await getExercises();
  const byId = new Map(all.map((e) => [e.id, e]));
  return session.exerciseIds.map((id) => byId.get(id)).filter((e): e is Exercise => Boolean(e));
}

// ---- AI insights cache (contract) ----

// One row per session, overwritten by every refreshInsights() run. The dashboard reads only this.
export async function saveInsights(insights: SessionInsights): Promise<void> {
  const c = insights.sessionCode.toUpperCase();
  const sb = db();
  if (sb) {
    const { error } = await sb.from("insights").upsert(
      {
        session_code: c,
        data: insights,
        based_on_attempt_count: insights.basedOnAttemptCount,
        updated_at: insights.updatedAt,
      },
      { onConflict: "session_code" },
    );
    if (!error) return;
    if (!isMissingSchema("saveInsights", error)) fail("saveInsights", error);
  }
  mem.insights.set(c, insights);
}

export async function getInsights(code: string): Promise<SessionInsights | null> {
  const c = code.trim().toUpperCase();
  const sb = db();
  if (sb) {
    const { data, error } = await sb.from("insights").select("data").eq("session_code", c).maybeSingle();
    if (!error) return data ? ((data as { data: SessionInsights }).data ?? null) : null;
    if (!isMissingSchema("getInsights", error)) fail("getInsights", error);
  }
  // Mock mode: DEMO42 starts with the cached insights refreshInsights() would produce, so the drawer and
  // options aren't empty on a fresh server.
  if (!sb && c === mockSession.code) return mem.insights.get(c) ?? mockSessionInsights;
  return mem.insights.get(c) ?? null;
}

export async function getAttemptCount(code: string): Promise<number> {
  const sb = db();
  if (!sb) return mockAttempts.filter((a) => a.sessionCode === code).length;
  const { count, error } = await sb
    .from("attempts")
    .select("id", { count: "exact", head: true })
    .eq("session_code", code);
  if (error) fail("getAttemptCount", error);
  return count ?? 0;
}

// ---- Attempts ----

export async function getAttempts(sessionCode: string): Promise<Attempt[]> {
  const sb = db();
  if (!sb) return mockAttempts.filter((a) => a.sessionCode === sessionCode);
  const { data, error } = await sb
    .from("attempts")
    .select(ATTEMPT_COLUMNS)
    .eq("session_code", sessionCode)
    .order("created_at");
  if (error) fail("getAttempts", error);
  return (data as AttemptRow[]).map(attemptFromRow);
}

// Full history for one student, oldest first.
export async function getStudentAttempts(sessionCode: string, studentId: string): Promise<Attempt[]> {
  const sb = db();
  if (!sb) {
    return mockAttempts
      .filter((a) => a.sessionCode === sessionCode && a.studentId === studentId)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }
  const { data, error } = await sb
    .from("attempts")
    .select(ATTEMPT_COLUMNS)
    .eq("session_code", sessionCode)
    .eq("student_id", studentId)
    .order("created_at", { ascending: true });
  if (error) fail("getStudentAttempts", error);
  return (data as AttemptRow[]).map(attemptFromRow);
}

// Server-only: called from /api/attempts.
export async function submitAttempt(
  attempt: Omit<Attempt, "id" | "createdAt">,
  studentName?: string,
): Promise<Attempt> {
  const sb = db();
  if (!sb) {
    return { ...attempt, id: `att-mock-${crypto.randomUUID()}`, createdAt: new Date().toISOString() };
  }
  if (studentName) {
    // Safety net for ids that didn't come from joinSession: make sure the dashboard has a name.
    const { error } = await sb
      .from("students")
      .upsert({ id: attempt.studentId, session_code: attempt.sessionCode, name: studentName }, {
        onConflict: "id",
        ignoreDuplicates: true,
      });
    if (error) console.warn(`[db] submitAttempt: could not upsert student ${attempt.studentId}: ${error.message}`);
  }
  const { data, error } = await sb
    .from("attempts")
    .insert({
      exercise_id: attempt.exerciseId,
      student_id: attempt.studentId,
      session_code: attempt.sessionCode,
      answer: attempt.answer,
      correct: attempt.correct,
      hints_used: attempt.hintsUsed,
      misconception: attempt.misconception ?? null,
    })
    .select(ATTEMPT_COLUMNS)
    .single();
  if (error) fail("submitAttempt", error);
  return attemptFromRow(data as AttemptRow);
}

// Set by /api/classify (or the classify step in /api/attempts).
export async function setAttemptMisconception(attemptId: string, misconception: string): Promise<void> {
  const sb = db();
  if (!sb) return;
  const { error } = await sb.from("attempts").update({ misconception }).eq("id", attemptId);
  if (error) fail("setAttemptMisconception", error);
}

// ---- Hints ----

// Hints given to this student on this exercise, oldest first.
export async function getHintEvents(sessionCode: string, studentId: string, exerciseId: string): Promise<HintEvent[]> {
  const sb = db();
  if (!sb) return [];
  const { data, error } = await sb
    .from("hints")
    .select(HINT_COLUMNS)
    .eq("session_code", sessionCode)
    .eq("student_id", studentId)
    .eq("exercise_id", exerciseId)
    .order("created_at", { ascending: true });
  if (error) fail("getHintEvents", error);
  return (data as HintRow[]).map((r) => ({
    level: Math.min(3, Math.max(1, r.level)) as Hint["level"],
    text: r.text,
    sessionCode: r.session_code,
    studentId: r.student_id,
    exerciseId: r.exercise_id,
    createdAt: new Date(r.created_at).toISOString(),
  }));
}

// Total hints used by this student on this exercise (what attempts/dashboard show as hintsUsed).
// Seeded attempts carry hints_used without hint rows, so take the larger of the two.
export async function getHintsUsed(sessionCode: string, studentId: string, exerciseId: string): Promise<number> {
  const sb = db();
  const attempts = (await getStudentAttempts(sessionCode, studentId)).filter((a) => a.exerciseId === exerciseId);
  const fromAttempts = Math.max(0, ...attempts.map((a) => a.hintsUsed));
  if (!sb) return fromAttempts;
  const { count, error } = await sb
    .from("hints")
    .select("id", { count: "exact", head: true })
    .eq("session_code", sessionCode)
    .eq("student_id", studentId)
    .eq("exercise_id", exerciseId);
  if (error) fail("getHintsUsed", error);
  return Math.max(fromAttempts, count ?? 0);
}

// Records a delivered hint; returns the new hintsUsed total.
export async function recordHint(event: Omit<HintEvent, "createdAt">): Promise<number> {
  const sb = db();
  if (!sb) return (await getHintsUsed(event.sessionCode, event.studentId, event.exerciseId)) + 1;
  const { error } = await sb.from("hints").insert({
    session_code: event.sessionCode,
    student_id: event.studentId,
    exercise_id: event.exerciseId,
    level: event.level,
    text: event.text,
  });
  if (error) fail("recordHint", error);
  return getHintsUsed(event.sessionCode, event.studentId, event.exerciseId);
}

// ---- Diagnoses ----

export async function getLatestDiagnosis(sessionCode: string, studentId: string): Promise<StudentDiagnosis | undefined> {
  const sb = db();
  if (!sb) return mockDiagnoses.find((d) => d.sessionCode === sessionCode && d.studentId === studentId);
  const { data, error } = await sb
    .from("diagnoses")
    .select(DIAGNOSIS_COLUMNS)
    .eq("session_code", sessionCode)
    .eq("student_id", studentId)
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) fail("getLatestDiagnosis", error);
  return data ? diagnosisFromRow(data as DiagnosisRow) : undefined;
}

// Appends to the diagnosis history; the newest row is the current diagnosis.
export async function saveDiagnosis(diagnosis: StudentDiagnosis): Promise<void> {
  const sb = db();
  if (!sb) return;
  const { error } = await sb.from("diagnoses").insert(diagnosisToRow(diagnosis));
  if (error) fail("saveDiagnosis", error);
}

// ---- Teacher dashboard (view models) ----

type SessionData = {
  students: Student[];
  attempts: Attempt[]; // oldest first
  exercises: Exercise[];
  hintsUsed: Map<string, number>; // key(studentId, exerciseId) -> hints used
  diagnoses: Map<string, StudentDiagnosis>; // studentId -> latest
};

// One round of queries for everything the dashboard needs (polled every 5s, so no N+1).
async function loadSession(sessionCode: string): Promise<SessionData> {
  const sb = db();
  let studentRows: Student[] = [];
  let hintRows: { student_id: string; exercise_id: string }[] = [];
  let diagnoses: StudentDiagnosis[];

  const [attempts, exercises] = await Promise.all([getAttempts(sessionCode), getExercises()]);
  if (!sb) {
    diagnoses = mockDiagnoses.filter((d) => d.sessionCode === sessionCode);
  } else {
    const [s, h, d] = await Promise.all([
      sb.from("students").select(STUDENT_COLUMNS).eq("session_code", sessionCode).order("created_at"),
      sb.from("hints").select("student_id, exercise_id").eq("session_code", sessionCode),
      sb
        .from("diagnoses")
        .select(DIAGNOSIS_COLUMNS)
        .eq("session_code", sessionCode)
        .order("updated_at", { ascending: false }),
    ]);
    if (s.error) fail("loadSession.students", s.error);
    if (h.error) fail("loadSession.hints", h.error);
    if (d.error) fail("loadSession.diagnoses", d.error);
    studentRows = (s.data as StudentRow[]).map((r) => ({ id: r.id, name: r.name }));
    hintRows = h.data as { student_id: string; exercise_id: string }[];
    diagnoses = (d.data as DiagnosisRow[]).map(diagnosisFromRow);
  }

  const hintsUsed = new Map<string, number>();
  const hintRowCounts = new Map<string, number>();
  for (const r of hintRows) {
    const k = key(r.student_id, r.exercise_id);
    hintRowCounts.set(k, (hintRowCounts.get(k) ?? 0) + 1);
  }
  for (const a of attempts) {
    const k = key(a.studentId, a.exerciseId);
    hintsUsed.set(k, Math.max(hintsUsed.get(k) ?? 0, a.hintsUsed));
  }
  for (const [k, n] of hintRowCounts) hintsUsed.set(k, Math.max(hintsUsed.get(k) ?? 0, n));

  const latestDiagnosis = new Map<string, StudentDiagnosis>();
  for (const d of diagnoses) if (!latestDiagnosis.has(d.studentId)) latestDiagnosis.set(d.studentId, d);

  // Roster order: joined students first (join order), then anyone only seen in attempts/hints.
  const names = new Map(studentRows.map((s) => [s.id, s.name]));
  const ids = [
    ...new Set([...studentRows.map((s) => s.id), ...attempts.map((a) => a.studentId), ...hintRows.map((h) => h.student_id)]),
  ];
  const students = ids.map((id) => ({ id, name: names.get(id) ?? mockName(id) ?? id }));

  return { students, attempts, exercises, hintsUsed, diagnoses: latestDiagnosis };
}

// One card per student, computed from live attempts, hints and the latest diagnosis.
export async function getStudentSummaries(sessionCode: string): Promise<StudentSummary[]> {
  return summarizeSession(sessionCode, await loadSession(sessionCode));
}

function summarizeSession(sessionCode: string, data: SessionData): StudentSummary[] {
  return data.students.map((s) => {
    const attempts = data.attempts.filter((a) => a.studentId === s.id);
    let hints = 0;
    for (const [k, n] of data.hintsUsed) if (k.startsWith(key(s.id, ""))) hints += n;
    return summarizeStudent(s, sessionCode, attempts, hints, data.diagnoses.get(s.id), data.exercises);
  });
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

function summarizeStudent(
  student: Student,
  sessionCode: string,
  attempts: Attempt[], // oldest first
  hintsUsed: number,
  diagnosis: StudentDiagnosis | undefined,
  exercises: Exercise[],
): StudentSummary {
  const correct = attempts.filter((a) => a.correct).length;
  const latest = attempts.at(-1);
  const title = (a: Attempt) => exercises.find((e) => e.id === a.exerciseId)?.title ?? a.exerciseId;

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
    ...(latest ? { currentExerciseId: latest.exerciseId } : {}),
    updatedAt: times.at(-1) ?? new Date().toISOString(),
  };
}

// Groups tagged attempts by misconception, most common first.
export async function getPatternSummaries(sessionCode: string): Promise<PatternSummary[]> {
  const [attempts, exercises] = await Promise.all([getAttempts(sessionCode), getExercises()]);
  return groupPatterns(attempts, exercises);
}

function groupPatterns(attempts: Attempt[], exercises: Exercise[]): PatternSummary[] {
  const byTag = new Map<string, Attempt[]>();
  for (const a of attempts) {
    if (!a.misconception) continue;
    byTag.set(a.misconception, [...(byTag.get(a.misconception) ?? []), a]);
  }
  return [...byTag.entries()]
    .map(([misconception, list]) => ({
      misconception,
      concept: exercises.find((e) => e.id === list[0].exerciseId)?.concept ?? "unknown",
      count: list.length,
      studentIds: [...new Set(list.map((a) => a.studentId))],
      exampleAttempt: list[list.length - 1], // most recent
    }))
    .sort((x, y) => y.studentIds.length - x.studentIds.length || y.count - x.count);
}

// ---- Teacher options (AI proposals are static mocks for now; teacher decisions are persisted) ----

type Decision = Pick<DashboardOption, "status" | "title" | "body" | "editedByTeacher" | "decidedAt">;

type DecisionRow = {
  option_id: string;
  status: "accepted" | "dismissed";
  title: string;
  body: string;
  edited_by_teacher: boolean;
  decided_at: string;
};

const DASHBOARD_KIND: Record<TeacherOption["kind"], DashboardOption["kind"]> = {
  reframe: "reexplain",
  warmup_exercise: "assign_exercise",
  pairing: "small_group",
  check_in: "small_group",
};

// AI TeacherOption (insights cache) → dashboard card. Starts "proposed"; decisions are merged on top.
export function toDashboardOption(sessionCode: string, o: TeacherOption): DashboardOption {
  return {
    id: o.id,
    sessionCode,
    kind: DASHBOARD_KIND[o.kind],
    title: o.title,
    body: o.rationale,
    targetStudentIds: o.targetStudentIds ?? [],
    status: "proposed",
    editedByTeacher: false,
  };
}

// Proposals: cached AI insights if any, else the static mocks (so the dashboard is never empty in dev).
async function proposedOptions(sessionCode: string): Promise<DashboardOption[]> {
  const insights = await getInsights(sessionCode);
  if (insights?.options.length) return insights.options.map((o) => toDashboardOption(sessionCode, o));
  return mockDashboardOptions.filter((o) => o.sessionCode === sessionCode);
}

// Every persisted teacher decision for the session (AI memory: don't re-suggest dismissed, build on accepted).
export async function getOptionDecisions(sessionCode: string): Promise<OptionDecisionRecord[]> {
  const sb = db();
  if (!sb) return [...memDecisionsFor(sessionCode).values()];
  const { data, error } = await sb
    .from("option_decisions")
    .select("option_id, status, title, body, edited_by_teacher, decided_at")
    .eq("session_code", sessionCode);
  if (error) fail("getOptionDecisions", error);
  return (data as DecisionRow[]).map((r) => ({
    sessionCode,
    optionId: r.option_id,
    status: r.status,
    title: r.title,
    body: r.body,
    editedByTeacher: r.edited_by_teacher,
    decidedAt: new Date(r.decided_at).toISOString(),
  }));
}

export async function getDashboardOptions(sessionCode: string): Promise<DashboardOption[]> {
  const proposed = await proposedOptions(sessionCode);
  if (proposed.length === 0) return proposed;
  const decisions = new Map<string, Decision>(
    (await getOptionDecisions(sessionCode)).map((d) => [
      d.optionId,
      { status: d.status, title: d.title, body: d.body, editedByTeacher: d.editedByTeacher, decidedAt: d.decidedAt },
    ]),
  );
  return proposed.map((o) => ({ ...o, ...decisions.get(o.id) }));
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
  const original = (await proposedOptions(sessionCode)).find((o) => o.id === optionId);
  if (!current || !original) return undefined;
  const sb = db();

  if (decision.action === "reset") {
    if (sb) {
      const { error } = await sb
        .from("option_decisions")
        .delete()
        .eq("session_code", sessionCode)
        .eq("option_id", optionId);
      if (error) fail("decideOption", error);
    } else {
      memDecisionsFor(sessionCode).delete(optionId);
    }
    return original;
  }

  const title = decision.action === "accept" ? (decision.title ?? current.title) : current.title;
  const body = decision.action === "accept" ? (decision.body ?? current.body) : current.body;
  const next: Decision = {
    status: decision.action === "accept" ? "accepted" : "dismissed",
    title,
    body,
    editedByTeacher: title !== original.title || body !== original.body,
    decidedAt: new Date().toISOString(),
  };
  if (sb) {
    const { error } = await sb.from("option_decisions").upsert(
      {
        session_code: sessionCode,
        option_id: optionId,
        status: next.status,
        title: next.title,
        body: next.body,
        edited_by_teacher: next.editedByTeacher,
        decided_at: next.decidedAt,
      },
      { onConflict: "session_code,option_id" },
    );
    if (error) fail("decideOption", error);
  } else {
    memDecisionsFor(sessionCode).set(optionId, {
      sessionCode,
      optionId,
      status: next.status === "accepted" ? "accepted" : "dismissed",
      title: next.title,
      body: next.body,
      editedByTeacher: next.editedByTeacher,
      decidedAt: next.decidedAt ?? new Date().toISOString(),
    });
  }
  return { ...current, ...next };
}

export async function getDashboard(sessionCode: string): Promise<DashboardSnapshot> {
  const [data, options, session, insights] = await Promise.all([
    loadSession(sessionCode),
    getDashboardOptions(sessionCode),
    getSession(sessionCode),
    getInsights(sessionCode),
  ]);
  return {
    sessionCode,
    diagnoses: summarizeSession(sessionCode, data),
    patterns: groupPatterns(data.attempts, data.exercises),
    options,
    generatedAt: new Date().toISOString(),
    session,
    recentAttempts: [...data.attempts].reverse().slice(0, 50),
    insights,
  };
}
