import { zodTextFormat } from "openai/helpers/zod";
import { z } from "zod";
import { getAttempts, getExercises, getOptionDecisions, getStudents, type Student } from "@/lib/db";
import type { Attempt, ClassPattern, Exercise, OptionDecisionRecord, StudentDiagnosis, TeacherOption } from "@/lib/types";
import { getModel, getOpenAI } from "./client";
import { misconceptionLabel } from "./misconceptions";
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
      misconception: z.string().nullable(), // cluster it addresses — used for a stable id
      targetStudentIds: z.array(z.string()).nullable(),
    }),
  ),
});

export type PatternsResult = {
  patterns: ClassPattern[];
  options: TeacherOption[];
  source: "model" | "baseline";
};

export type PatternsContext = {
  sessionCode: string;
  attempts: Attempt[]; // oldest first, with fresh misconception tags
  students: Student[];
  exercises: Exercise[];
  diagnoses: StudentDiagnosis[];
  decisions: OptionDecisionRecord[];
  previousOptions: TeacherOption[]; // last cached options (to carry accepted ones forward)
};

type Ctx = PatternsContext & { conceptOf: (exerciseId: string) => string; nameOf: (studentId: string) => string };

function studentStats({ attempts, students, diagnoses }: Ctx) {
  return students.map((s) => {
    const mine = attempts.filter((a) => a.studentId === s.id);
    return {
      ...s,
      tries: mine.length,
      correct: mine.filter((a) => a.correct).length,
      hints: mine.reduce((n, a) => n + a.hintsUsed, 0),
      diagnosis: diagnoses.find((d) => d.studentId === s.id),
    };
  });
}

// Deterministic: group wrong attempts by exact tag. Used as model input and as fallback.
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

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);

// Stable id: reframe/warm-up → kind + misconception they address; pairing/check-in → kind + targets.
// Same suggestion across refreshes → same id, so teacher decisions (accept/dismiss) stick to it.
export function optionId(o: Omit<TeacherOption, "id">, misconception?: string | null): string {
  const people = o.targetStudentIds?.length ? [...o.targetStudentIds].sort().join("-") : "";
  const topic = misconception ? slug(misconception) : "";
  const byTopic = o.kind === "reframe" || o.kind === "warmup_exercise";
  return `opt-${o.kind}-${(byTopic ? topic || people : people || topic) || slug(o.title)}`;
}

type Draft = Omit<TeacherOption, "id"> & { misconception?: string | null };
const withId = ({ misconception, ...o }: Draft): TeacherOption => ({ id: optionId(o, misconception), ...o });

// Struggling students (most wrong first) and strong ones, from diagnoses first, stats second.
function rankStudents(ctx: Ctx) {
  const stats = studentStats(ctx).filter((s) => s.tries > 0);
  const wrong = (s: (typeof stats)[number]) => s.tries - s.correct;
  const struggling = stats
    .filter((s) => s.diagnosis?.needs === "support" || (!s.diagnosis && wrong(s) >= 2))
    .sort((a, b) => wrong(b) - wrong(a) || b.hints - a.hints);
  const strong = stats
    .filter((s) => !struggling.includes(s) && (s.diagnosis?.needs === "challenge" || s.correct === s.tries))
    .sort((a, b) => b.correct - a.correct || a.hints - b.hints);
  return { struggling, strong };
}

// Ranked candidates: the first three are the default pick; the rest are replacements when the teacher
// has dismissed or accepted earlier ones.
function baselineOptions(ctx: Ctx, patterns: ClassPattern[]): Draft[] {
  const total = ctx.students.length;
  const names = (ids: string[]) => ids.map(ctx.nameOf).join(", ");
  const reframe = (p: ClassPattern): Draft => ({
    title: `Tomorrow: re-explain ${p.concept} — ${misconceptionLabel(p.misconception)}`,
    rationale: `${p.studentIds.length} of ${total} students (${names(p.studentIds)}) show it; e.g. ${p.exampleAttemptIds.join(", ")}.`,
    kind: "reframe",
    misconception: p.misconception,
    targetStudentIds: p.studentIds,
  });
  const warmup = (p: ClassPattern): Draft => ({
    title: `Warm-up: a short exercise on ${misconceptionLabel(p.misconception)}`,
    rationale: `${p.studentIds.length} students (${names(p.studentIds)}) tripped on ${p.concept}; a 5-minute warm-up surfaces it before new material.`,
    kind: "warmup_exercise",
    misconception: p.misconception,
    targetStudentIds: p.studentIds,
  });
  const { strong, struggling } = rankStudents(ctx);
  type S = (typeof struggling)[number];
  const pair = (a: S, b: S): Draft => ({
    title: `Pair ${a.name} with ${b.name}`,
    rationale:
      `${a.name}: ${a.correct}/${a.tries} correct. ${b.name}: ${b.tries - b.correct} wrong, ${b.hints} hints` +
      (b.diagnosis ? ` — ${b.diagnosis.hypothesis}` : "."),
    kind: "pairing",
    targetStudentIds: [a.id, b.id],
  });
  const checkIn = (s: S): Draft => ({
    title: `Check in with ${s.name}`,
    rationale: `${s.tries - s.correct} wrong attempts and ${s.hints} hints used` + (s.diagnosis ? ` — ${s.diagnosis.hypothesis}` : "."),
    kind: "check_in",
    targetStudentIds: [s.id],
  });

  const [top, second] = patterns;
  const pairs = struggling.flatMap((b, i) => (strong.length ? [pair(strong[i % strong.length], b)] : []));
  return [
    ...(top ? [reframe(top), warmup(second ?? top)] : []),
    ...pairs.slice(0, 1),
    ...struggling.slice(0, 1).map(checkIn),
    ...patterns.slice(1, 3).map(reframe),
    ...(second ? [warmup(top)] : []),
    ...pairs.slice(1),
    ...struggling.slice(1).map(checkIn),
  ];
}

function promptInput(ctx: Ctx, baseline: ClassPattern[]) {
  const title = (id: string) => ctx.exercises.find((e) => e.id === id)?.title ?? id;
  const stats = studentStats(ctx)
    .map(
      (s) =>
        `${s.id} (${s.name}): ${s.correct}/${s.tries} correct, ${s.hints} hints` +
        (s.diagnosis ? ` · diagnosis: ${s.diagnosis.hypothesis} [needs ${s.diagnosis.needs}, ${s.diagnosis.confidence}]` : ""),
    )
    .join("\n");
  const wrong = ctx.attempts
    .filter((a) => !a.correct)
    .map(
      (a) =>
        `[${a.id}] ${ctx.nameOf(a.studentId)} (${a.studentId}) · ${title(a.exerciseId)} ` +
        `· concept ${ctx.conceptOf(a.exerciseId)} · answer ${JSON.stringify(a.answer)} · hints ${a.hintsUsed} ` +
        `· tag ${a.misconception ?? "none"}`,
    )
    .join("\n");
  const tags = baseline.map((p) => `${p.misconception}: ${p.studentIds.length} students`).join("\n");
  const dismissed = ctx.decisions.filter((d) => d.status === "dismissed");
  const accepted = ctx.decisions.filter((d) => d.status === "accepted");
  const memory = [
    dismissed.length
      ? `Teacher DISMISSED these (do not suggest them or equivalents again):\n${dismissed.map((d) => `- ${d.title}`).join("\n")}`
      : "",
    accepted.length
      ? `Teacher ACCEPTED these (already planned — don't duplicate; suggest follow-ups that build on them):\n${accepted
          .map((d) => `- ${d.title}: ${d.body}`)
          .join("\n")}`
      : "",
  ]
    .filter(Boolean)
    .join("\n\n");
  return [
    `Session ${ctx.sessionCode}`,
    `Students:\n${stats}`,
    `Incorrect attempts:\n${wrong}`,
    `Raw tag counts:\n${tags || "none"}`,
    memory,
  ]
    .filter(Boolean)
    .join("\n\n");
}

// Keep only ids that exist; drop empty clusters.
function cleanPatterns(ctx: Ctx, out: z.infer<typeof PatternsOutput>): ClassPattern[] {
  const studentIds = new Set(ctx.students.map((s) => s.id));
  const attemptIds = new Set(ctx.attempts.map((a) => a.id));
  return out.patterns
    .map((p) => ({
      sessionCode: ctx.sessionCode,
      misconception: p.misconception,
      concept: p.concept,
      studentIds: [...new Set(p.studentIds.filter((id) => studentIds.has(id)))],
      exampleAttemptIds: p.exampleAttemptIds.filter((id) => attemptIds.has(id)),
    }))
    .filter((p) => p.studentIds.length > 0)
    .sort((a, b) => b.studentIds.length - a.studentIds.length);
}

function cleanDrafts(ctx: Ctx, out: z.infer<typeof PatternsOutput>): Draft[] {
  const studentIds = new Set(ctx.students.map((s) => s.id));
  return out.options.map((o) => {
    const targets = o.targetStudentIds?.filter((id) => studentIds.has(id));
    return {
      title: o.title,
      rationale: o.rationale,
      kind: o.kind,
      misconception: o.misconception,
      ...(targets?.length ? { targetStudentIds: targets } : {}),
    };
  });
}

const FOR_TOMORROW = new Set<TeacherOption["kind"]>(["reframe", "warmup_exercise"]);

// Final option list: memory + coverage rules, regardless of who proposed the drafts.
// - drop dismissed ids; accepted ones are carried forward as-is (pinned after the new suggestions)
// - 2–3 new suggestions incl. at least one for-tomorrow (reframe/warm-up) and one pairing when possible
function finalizeOptions(ctx: Ctx, drafts: Draft[], fallback: Draft[]): TeacherOption[] {
  const dismissed = new Set(ctx.decisions.filter((d) => d.status === "dismissed").map((d) => d.optionId));
  const accepted = new Set(ctx.decisions.filter((d) => d.status === "accepted").map((d) => d.optionId));
  const seen = new Set<string>();
  const usable = (list: Draft[]) =>
    list.map(withId).filter((o) => {
      if (dismissed.has(o.id) || accepted.has(o.id) || seen.has(o.id)) return false;
      seen.add(o.id);
      return true;
    });

  const proposed = usable(drafts);
  const backup = usable(fallback);
  const pick: TeacherOption[] = proposed.slice(0, 3);
  const ensure = (test: (o: TeacherOption) => boolean) => {
    if (pick.some(test)) return;
    const extra = backup.find(test) ?? proposed.slice(3).find(test);
    if (!extra) return;
    if (pick.length >= 3) {
      // make room: drop the last option whose group (for-tomorrow / pairing / check-in) appears twice
      const group = (o: TeacherOption) => (FOR_TOMORROW.has(o.kind) ? "tomorrow" : o.kind);
      let i = pick.length - 1;
      while (i > 0 && pick.filter((p) => group(p) === group(pick[i])).length < 2) i--;
      pick.splice(i, 1);
    }
    pick.push(extra);
  };
  ensure((o) => FOR_TOMORROW.has(o.kind));
  ensure((o) => o.kind === "pairing");
  for (const o of [...backup, ...proposed.slice(3)]) if (pick.length < 2 && !pick.includes(o)) pick.push(o);

  const carried = ctx.previousOptions.filter((o) => accepted.has(o.id) && !pick.some((p) => p.id === o.id));
  return [...pick, ...carried];
}

function toCtx(c: PatternsContext): Ctx {
  const concept = new Map(c.exercises.map((e) => [e.id, e.concept]));
  const name = new Map(c.students.map((s) => [s.id, s.name]));
  return { ...c, conceptOf: (id) => concept.get(id) ?? "unknown", nameOf: (id) => name.get(id) ?? id };
}

// Cluster the class + propose teacher options. Pass a context from refreshInsights; without one
// it loads from the db (no previous options, so accepted options aren't carried).
export async function findClassPatterns(sessionCode: string, context?: PatternsContext): Promise<PatternsResult> {
  const ctx = toCtx(
    context ?? {
      sessionCode,
      ...(await Promise.all([getAttempts(sessionCode), getStudents(sessionCode), getExercises(), getOptionDecisions(sessionCode)]).then(
        ([attempts, students, exercises, decisions]) => ({ attempts, students, exercises, decisions }),
      )),
      diagnoses: [],
      previousOptions: [],
    },
  );

  const baseline = baselinePatterns(ctx);
  const baselineDrafts = baselineOptions(ctx, baseline);
  const fallback = (): PatternsResult => ({
    patterns: baseline,
    options: finalizeOptions(ctx, baselineDrafts, []),
    source: "baseline",
  });

  const model = getModel();
  if (!model || !ctx.attempts.some((a) => !a.correct)) return fallback();

  try {
    const res = await getOpenAI().responses.parse({
      model,
      instructions: PATTERNS_SYSTEM,
      input: promptInput(ctx, baseline),
      text: { format: zodTextFormat(PatternsOutput, "class_patterns") },
    });
    const parsed = PatternsOutput.safeParse(res.output_parsed);
    if (parsed.success) {
      const patterns = cleanPatterns(ctx, parsed.data);
      const options = finalizeOptions(ctx, cleanDrafts(ctx, parsed.data), baselineDrafts);
      if (patterns.length > 0 && options.length >= 2) return { patterns, options, source: "model" };
      console.warn("[patterns] model output unusable after validation:", { patterns, options });
    } else {
      console.warn("[patterns] invalid model output:", parsed.error);
    }
  } catch (err) {
    console.error("[patterns] model call failed:", err);
  }
  return fallback();
}
