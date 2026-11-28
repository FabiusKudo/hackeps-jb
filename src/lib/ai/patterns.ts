import { zodTextFormat } from "openai/helpers/zod";
import { z } from "zod";
import { getAttempts, getExercises, getStudents, type Student } from "@/lib/db";
import type { Attempt, ClassPattern, TeacherOption } from "@/lib/types";
import { getModel, getOpenAI } from "./client";
import { PATTERNS_SYSTEM } from "./prompts";

const OptionKind = z.enum(["reframe", "warmup_exercise", "pairing", "check_in"]);

// What the model must return (strict structured output: no optional fields, so nullable instead).
const PatternsOutput = z.object({
  patterns: z.array(
    z.object({
      misconception: z.string(),
      concept: z.string(),
      studentIds: z.array(z.string()),
      exampleAttemptIds: z.array(z.string()),
    }),
  ),
  options: z.array(
    z.object({
      title: z.string(),
      rationale: z.string(),
      kind: OptionKind,
      targetStudentIds: z.array(z.string()).nullable(),
    }),
  ),
});

export type PatternsResult = {
  patterns: ClassPattern[];
  options: TeacherOption[];
  source: "model" | "baseline";
};

type Ctx = {
  sessionCode: string;
  attempts: Attempt[];
  students: Student[];
  conceptOf: (exerciseId: string) => string;
};

function studentStats({ attempts, students }: Ctx) {
  return students.map((s) => {
    const mine = attempts.filter((a) => a.studentId === s.id);
    return {
      ...s,
      tries: mine.length,
      correct: mine.filter((a) => a.correct).length,
      hints: mine.reduce((n, a) => n + a.hintsUsed, 0),
    };
  });
}

// Step 1 — deterministic: group wrong attempts by exact tag. Used as model input and as fallback.
function baselinePatterns(ctx: Ctx): ClassPattern[] {
  const groups = new Map<string, Attempt[]>();
  for (const a of ctx.attempts) {
    if (a.correct || !a.misconception) continue;
    groups.set(a.misconception, [...(groups.get(a.misconception) ?? []), a]);
  }
  return [...groups.entries()]
    .map(([misconception, list]) => ({
      sessionCode: ctx.sessionCode,
      misconception,
      concept: ctx.conceptOf(list[0].exerciseId),
      studentIds: [...new Set(list.map((a) => a.studentId))],
      exampleAttemptIds: list.slice(0, 3).map((a) => a.id),
    }))
    .sort((a, b) => b.studentIds.length - a.studentIds.length);
}

// Stable id: same kind + same targets → same id across refreshes, so teacher decisions stick.
// STUB(owner: stream 3) — refine if needed.
export function optionId(o: Omit<TeacherOption, "id">): string {
  const who = o.targetStudentIds?.length ? [...o.targetStudentIds].sort().join("-") : "";
  const what = who || o.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);
  return `opt-${o.kind}-${what}`;
}

const withId = (o: Omit<TeacherOption, "id">): TeacherOption => ({ id: optionId(o), ...o });

function baselineOptions(ctx: Ctx, patterns: ClassPattern[]): TeacherOption[] {
  const stats = studentStats(ctx);
  const name = (id: string) => ctx.students.find((s) => s.id === id)?.name ?? id;
  const options: Omit<TeacherOption, "id">[] = [];

  const top = patterns[0];
  if (top) {
    options.push({
      title: `Re-explain ${top.concept} (${top.misconception.replaceAll("_", " ")})`,
      rationale: `${top.studentIds.length} of ${stats.length} students: ${top.studentIds.map(name).join(", ")}.`,
      kind: "reframe",
      targetStudentIds: top.studentIds,
    });
  }
  const stuck = [...stats].filter((s) => s.correct < s.tries).sort((a, b) => b.hints - a.hints)[0];
  if (stuck) {
    options.push({
      title: `Check in with ${stuck.name}`,
      rationale: `${stuck.tries - stuck.correct} wrong attempts and ${stuck.hints} hints used.`,
      kind: "check_in",
      targetStudentIds: [stuck.id],
    });
  }
  const strong = stats.find((s) => s.tries > 0 && s.correct === s.tries && s.id !== stuck?.id);
  if (strong && stuck) {
    options.push({
      title: `Pair ${strong.name} with ${stuck.name}`,
      rationale: `${strong.name} solved all ${strong.tries} attempts; ${stuck.name} is struggling.`,
      kind: "pairing",
      targetStudentIds: [strong.id, stuck.id],
    });
  }
  return options.slice(0, 3).map(withId);
}

function promptInput(ctx: Ctx, baseline: ClassPattern[], exerciseTitle: (id: string) => string) {
  const nameOf = new Map(ctx.students.map((s) => [s.id, s.name]));
  const stats = studentStats(ctx)
    .map((s) => `${s.id} (${s.name}): ${s.correct}/${s.tries} correct, ${s.hints} hints`)
    .join("\n");
  const wrong = ctx.attempts
    .filter((a) => !a.correct)
    .map(
      (a) =>
        `[${a.id}] ${nameOf.get(a.studentId) ?? a.studentId} (${a.studentId}) · ${exerciseTitle(a.exerciseId)} ` +
        `· concept ${ctx.conceptOf(a.exerciseId)} · answer ${JSON.stringify(a.answer)} · hints ${a.hintsUsed} ` +
        `· tag ${a.misconception ?? "none"}`,
    )
    .join("\n");
  const tags = baseline.map((p) => `${p.misconception}: ${p.studentIds.length} students`).join("\n");
  return `Session ${ctx.sessionCode}\n\nStudents:\n${stats}\n\nIncorrect attempts:\n${wrong}\n\nRaw tag counts:\n${tags || "none"}`;
}

// Step 3 — keep only ids that exist; enforce 2–3 options.
function sanitize(ctx: Ctx, out: z.infer<typeof PatternsOutput>) {
  const studentIds = new Set(ctx.students.map((s) => s.id));
  const attemptIds = new Set(ctx.attempts.map((a) => a.id));
  const patterns: ClassPattern[] = out.patterns
    .map((p) => ({
      sessionCode: ctx.sessionCode,
      misconception: p.misconception,
      concept: p.concept,
      studentIds: [...new Set(p.studentIds.filter((id) => studentIds.has(id)))],
      exampleAttemptIds: p.exampleAttemptIds.filter((id) => attemptIds.has(id)),
    }))
    .filter((p) => p.studentIds.length > 0)
    .sort((a, b) => b.studentIds.length - a.studentIds.length);
  const options: TeacherOption[] = out.options.slice(0, 3).map((o) => {
    const targets = o.targetStudentIds?.filter((id) => studentIds.has(id));
    return withId({ title: o.title, rationale: o.rationale, kind: o.kind, ...(targets?.length ? { targetStudentIds: targets } : {}) });
  });
  return { patterns, options };
}

export async function findClassPatterns(sessionCode: string): Promise<PatternsResult> {
  const [attempts, students, exercises] = await Promise.all([
    getAttempts(sessionCode),
    getStudents(sessionCode),
    getExercises(),
  ]);
  const byId = new Map(exercises.map((e) => [e.id, e]));
  const ctx: Ctx = {
    sessionCode,
    attempts,
    students,
    conceptOf: (id) => byId.get(id)?.concept ?? "unknown",
  };

  const baseline = baselinePatterns(ctx);
  const fallback = (): PatternsResult => ({
    patterns: baseline,
    options: baselineOptions(ctx, baseline),
    source: "baseline",
  });

  const model = getModel();
  if (!model || !attempts.some((a) => !a.correct)) return fallback();

  try {
    const res = await getOpenAI().responses.parse({
      model,
      instructions: PATTERNS_SYSTEM,
      input: promptInput(ctx, baseline, (id) => byId.get(id)?.title ?? id),
      text: { format: zodTextFormat(PatternsOutput, "class_patterns") },
    });
    const parsed = PatternsOutput.safeParse(res.output_parsed);
    if (parsed.success) {
      const clean = sanitize(ctx, parsed.data);
      if (clean.patterns.length > 0 && clean.options.length >= 2) return { ...clean, source: "model" };
      console.warn("[patterns] model output unusable after validation:", clean);
    } else {
      console.warn("[patterns] invalid model output:", parsed.error);
    }
  } catch (err) {
    console.error("[patterns] model call failed:", err);
  }
  return fallback();
}
