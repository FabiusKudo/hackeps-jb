// Contract entry points for the AI layer (CONTRACTS.md). Server-only.
//
// refreshInsights is the multi-step loop behind the teacher dashboard:
//   1. classify  — tag wrong attempts that have no misconception yet (fixed taxonomy)
//   2. diagnose  — re-diagnose ONLY students with new activity, feeding their previous diagnosis back in
//   3. cluster   — group misconceptions across the whole class
//   4. options   — 2–3 teacher options with stable ids, shaped by the teacher's past accept/dismiss decisions
// The result is cached (saveInsights); the dashboard only ever reads the cache.
import "server-only";
import {
  getAttemptCount,
  getAttempts,
  getExercises,
  getInsights,
  getLatestDiagnosis,
  getOptionDecisions,
  getStudents,
  saveInsights,
  setAttemptMisconception,
} from "@/lib/db";
import type { Attempt, Exercise, ExerciseKind, SessionInsights, StudentDiagnosis } from "@/lib/types";
import { mockExercises } from "@/mocks";
import { classifyAttempt } from "./classify";
import { diagnoseStudent } from "./diagnose";
import { findClassPatterns } from "./patterns";

export interface GenerateInput {
  concept: string;
  kind: ExerciseKind;
  baseExerciseId?: string;
  count: 1 | 2 | 3;
  language: "python";
}

// Tags a wrong attempt with a misconception (fixed taxonomy). Correct attempts stay untagged.
export { classifyAttempt } from "./classify";

const REFRESH_MIN_MS = 30_000;
const MAX_CLASSIFY_PER_RUN = 20;
const CONCURRENCY = 4;

// What the last run did — for the x-insights-* debug headers and the demo ("why did it change?").
export type InsightsRunMeta = {
  ran: boolean; // false = served from cache
  classified: number;
  rediagnosed: string[]; // student ids
  reusedDiagnoses: number;
  patternsSource: "model" | "baseline" | "cache";
  ms: number;
};

const inflight = new Map<string, Promise<SessionInsights>>();
const trailing = new Set<string>();
const tagOverlay = new Map<string, string>(); // attemptId → tag; keeps tags when the db is in mock mode
const lastRun = new Map<string, InsightsRunMeta>();

export const getLastRunMeta = (code: string) => lastRun.get(code.toUpperCase());

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await fn(items[i]);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return out;
}

// Throttled: returns the cache unless the attempt count changed AND >=30s passed (or force).
// If attempts changed inside the 30s window, the first caller waits out the window and then runs
// (a trailing refresh), so the last attempts of a burst are never left out. Others get the cache.
export async function refreshInsights(sessionCode: string, opts?: { force?: boolean }): Promise<SessionInsights> {
  const code = sessionCode.toUpperCase();
  const [cached, count] = await Promise.all([getInsights(code), getAttemptCount(code)]);
  if (cached && !opts?.force) {
    if (cached.basedOnAttemptCount === count) return cached;
    const elapsed = Date.now() - Date.parse(cached.updatedAt);
    if (elapsed < REFRESH_MIN_MS) {
      if (trailing.has(code) || inflight.has(code)) return cached;
      trailing.add(code);
      try {
        await sleep(REFRESH_MIN_MS - elapsed);
      } finally {
        trailing.delete(code);
      }
      return refreshInsights(code);
    }
  }

  const running = inflight.get(code);
  if (running) return running;
  const run = runPipeline(code, cached).finally(() => inflight.delete(code));
  inflight.set(code, run);
  return run;
}

async function runPipeline(code: string, cached: SessionInsights | null): Promise<SessionInsights> {
  const started = Date.now();
  const [raw, students, exercises, decisions] = await Promise.all([
    getAttempts(code),
    getStudents(code),
    getExercises(),
    getOptionDecisions(code),
  ]);
  const exById = new Map(exercises.map((e) => [e.id, e]));
  const attempts: Attempt[] = raw.map((a) => {
    const tag = a.misconception ?? tagOverlay.get(a.id);
    return tag ? { ...a, misconception: tag } : a;
  });

  // 1. classify untagged wrong attempts (newest first, capped per run)
  const untagged = attempts
    .filter((a) => !a.correct && !a.misconception && exById.has(a.exerciseId))
    .slice(-MAX_CLASSIFY_PER_RUN);
  const newlyTagged = new Set<string>(); // student ids whose evidence changed
  await mapLimit(untagged, CONCURRENCY, async (a) => {
    const { misconception } = await classifyAttempt(a, exById.get(a.exerciseId) as Exercise);
    if (!misconception) return;
    a.misconception = misconception;
    tagOverlay.set(a.id, misconception);
    newlyTagged.add(a.studentId);
    await setAttemptMisconception(a.id, misconception).catch((err) =>
      console.error("[insights] setAttemptMisconception:", err),
    );
  });

  // 2. diagnose only students with activity newer than their current diagnosis
  const fromCache = new Map((cached?.diagnoses ?? []).map((d) => [d.studentId, d]));
  const rediagnosed: string[] = [];
  const diagnoses = await mapLimit(students, CONCURRENCY, async (s): Promise<StudentDiagnosis | undefined> => {
    const mine = attempts.filter((a) => a.studentId === s.id);
    const previous = fromCache.get(s.id) ?? (await getLatestDiagnosis(code, s.id));
    if (mine.length === 0) return previous;
    const lastActivity = Date.parse(mine[mine.length - 1].createdAt);
    if (previous && Date.parse(previous.updatedAt) >= lastActivity && !newlyTagged.has(s.id)) return previous;
    rediagnosed.push(s.id);
    return diagnoseStudent(code, s.id, { attempts: mine, exercises, previous });
  });
  const present = diagnoses.filter((d): d is StudentDiagnosis => Boolean(d));

  // 3 + 4. cluster the class and propose options (with decision memory)
  const { patterns, options, source } = await findClassPatterns(code, {
    sessionCode: code,
    attempts,
    students,
    exercises,
    diagnoses: present,
    decisions,
    previousOptions: cached?.options ?? [],
  });

  const insights: SessionInsights = {
    sessionCode: code,
    patterns,
    options,
    diagnoses: present,
    basedOnAttemptCount: raw.length,
    updatedAt: new Date().toISOString(),
  };
  await saveInsights(insights);
  lastRun.set(code, {
    ran: true,
    classified: untagged.length,
    rediagnosed,
    reusedDiagnoses: present.length - rediagnosed.length,
    patternsSource: source,
    ms: Date.now() - started,
  });
  return insights;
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
