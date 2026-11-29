// AI exercise drafts. Every draft needs teacher review before it reaches students
// (POST /api/sessions/CODE/exercises); nothing here saves anything.
import { zodTextFormat } from "openai/helpers/zod";
import { z } from "zod";
import { getExercise } from "@/lib/db";
import type { Exercise, ExerciseKind } from "@/lib/types";
import { mockExercises } from "@/mocks";
import { getModel, getOpenAI } from "./client";
import { isMisconceptionTag, MISCONCEPTIONS } from "./misconceptions";
import { GENERATE_SYSTEM } from "./prompts";

export interface GenerateInput {
  concept: string;
  kind: ExerciseKind;
  baseExerciseId?: string;
  count: 1 | 2 | 3;
  language: "python";
}

const DRAFT_PREFIX = "draft-";
export const isDraft = (e: Pick<Exercise, "id">) => e.id.startsWith(DRAFT_PREFIX);

// Strict structured output: every field present, nullable where kind-specific.
const GenerateOutput = z.object({
  exercises: z.array(
    z.object({
      title: z.string(),
      concept: z.string(),
      lines: z.array(z.string()),
      bugLine: z.number().int().nullable(), // 0-based, find_bug only
      expectedOutput: z.string().nullable(), // predict_output only
    }),
  ),
});
type Raw = z.infer<typeof GenerateOutput>["exercises"][number];

// Per-kind rules a draft must pass to be gradable.
const ValidDraft = z.object({
    title: z.string().trim().min(3).max(80),
    concept: z.string().trim().min(1).max(60),
    lines: z
      .array(z.string().transform((l) => l.replace(/\t/g, "    ").trimEnd()))
      .min(3, "at least 3 lines")
      .max(12, "at most 12 lines")
      .refine((ls) => ls.every((l) => l.trim().length > 0), "no empty lines")
      .refine((ls) => ls.every((l) => !l.includes("```")), "no markdown fences"),
    bugLine: z.number().int().nullable(),
    expectedOutput: z.string().nullable(),
  });

function kindIssues(kind: ExerciseKind, d: z.infer<typeof ValidDraft>): string[] {
  const issues: string[] = [];
  if (kind === "parsons" && new Set(d.lines.map((l) => l.trim())).size !== d.lines.length) {
    issues.push("parsons lines must be unique (duplicate lines make the order ambiguous)");
  }
  if (kind === "find_bug" && (d.bugLine === null || d.bugLine < 0 || d.bugLine >= d.lines.length)) {
    issues.push(`bugLine must be a 0-based index between 0 and ${d.lines.length - 1}`);
  }
  if (kind === "predict_output" && !d.expectedOutput?.trim()) issues.push("expectedOutput is required");
  return issues;
}

function validate(kind: ExerciseKind, raw: Raw, i: number): { exercise?: Exercise; issues: string[] } {
  const parsed = ValidDraft.safeParse(raw);
  if (!parsed.success) return { issues: parsed.error.issues.map((x) => `exercise ${i + 1}: ${x.path.join(".")} ${x.message}`) };
  const d = parsed.data;
  const issues = kindIssues(kind, d).map((x) => `exercise ${i + 1}: ${x}`);
  if (issues.length) return { issues };
  return {
    issues: [],
    exercise: {
      id: `${DRAFT_PREFIX}${kind}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      kind,
      title: d.title,
      concept: d.concept,
      language: "python",
      lines: d.lines,
      ...(kind === "find_bug" ? { bugLine: d.bugLine as number } : {}),
      ...(kind === "predict_output" ? { expectedOutput: (d.expectedOutput as string).replace(/\s+$/, "") } : {}),
    },
  };
}

const KIND_RULES: Record<ExerciseKind, string> = {
  parsons: "Parsons problem: `lines` is the complete program in the CORRECT order (students get it shuffled). Write it as a small function (def ... / return) like `def sum_evens(numbers):`, so most lines depend on the ones before. Every line must be unique. Avoid two independent statements that could be swapped; never use artificial tricks (like `x - x`) to force an order. bugLine and expectedOutput: null.",
  find_bug: "Find the bug: `lines` is a program with EXACTLY ONE buggy line that reflects a realistic beginner misconception; the rest is correct. bugLine = 0-based index of that line. Do not mark the bug with comments. expectedOutput: null.",
  predict_output: "Predict the output: `lines` is a deterministic program using print(); expectedOutput is EXACTLY what it prints (lines separated by \\n). No input(), randomness or time. bugLine: null.",
};

function generateInput(input: GenerateInput, base: Exercise | undefined, rejected: string[]) {
  const tag = input.concept.trim();
  const target = isMisconceptionTag(tag)
    ? `Target misconception: ${tag} — ${MISCONCEPTIONS[tag]} Set concept to the topic it belongs to (e.g. "loops"), not the tag.`
    : `Concept: ${tag}`;
  return [
    `Write ${input.count} ${input.kind} exercise(s) in Python for beginners.`,
    target,
    KIND_RULES[input.kind],
    base
      ? `Make variants of this exercise: same concept and difficulty, different context and names, not a copy.\n${base.title}\n${base.lines.join("\n")}`
      : "",
    rejected.length ? `Your previous drafts were rejected: ${rejected.join("; ")}. Fix these problems.` : "",
  ]
    .filter(Boolean)
    .join("\n\n");
}

// No model: copies of the closest library exercise, clearly marked as drafts.
function fallbackDrafts(input: GenerateInput, base: Exercise | undefined): Exercise[] {
  const src = base?.kind === input.kind ? base : mockExercises.find((e) => e.kind === input.kind);
  if (!src) return [];
  return Array.from({ length: input.count }, (_, i) => ({
    ...src,
    id: `${DRAFT_PREFIX}${src.id}-${Date.now().toString(36)}-${i + 1}`,
    title: `${src.title} (draft ${i + 1})`,
    concept: input.concept,
  }));
}

const MAX_TRIES = 2;

export async function generateExercises(input: GenerateInput): Promise<Exercise[]> {
  const base = input.baseExerciseId ? await getExercise(input.baseExerciseId) : undefined;
  const model = getModel();
  if (!model) return fallbackDrafts(input, base);

  const valid: Exercise[] = [];
  const rejected: string[] = [];
  try {
    for (let t = 0; t < MAX_TRIES && valid.length < input.count; t++) {
      const res = await getOpenAI().responses.parse({
        model,
        instructions: GENERATE_SYSTEM,
        input: generateInput({ ...input, count: (input.count - valid.length) as GenerateInput["count"] }, base, rejected),
        text: { format: zodTextFormat(GenerateOutput, "exercises") },
      });
      const parsed = GenerateOutput.safeParse(res.output_parsed);
      if (!parsed.success) {
        rejected.push("output did not match the schema");
        continue;
      }
      const baseCode = base?.lines.join("\n");
      parsed.data.exercises.forEach((raw, i) => {
        const r = validate(input.kind, raw, i);
        if (r.exercise && r.exercise.lines.join("\n") === baseCode) r.issues.push(`exercise ${i + 1}: identical to the base exercise`);
        if (r.exercise && !r.issues.length) valid.push(r.exercise);
        else rejected.push(...r.issues);
      });
      if (rejected.length) console.warn("[generate] rejected drafts:", rejected);
    }
  } catch (err) {
    console.error("[generate] model call failed:", err);
  }
  return valid.length ? valid.slice(0, input.count) : fallbackDrafts(input, base);
}
