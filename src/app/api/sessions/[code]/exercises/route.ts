import { z } from "zod";
import { addExerciseToSession, getSession } from "@/lib/db";

const ExerciseSchema = z.object({
  id: z.string().min(1),
  kind: z.enum(["parsons", "find_bug", "predict_output"]),
  title: z.string().trim().min(1),
  concept: z.string().trim().min(1),
  language: z.enum(["python", "javascript"]),
  lines: z.array(z.string()).min(1),
  bugLine: z.number().int().min(0).optional(),
  expectedOutput: z.string().optional(),
}).superRefine((e, ctx) => {
  // A playable exercise needs its answer key; otherwise grading would mark everything wrong.
  if (e.kind === "find_bug" && (e.bugLine === undefined || e.bugLine >= e.lines.length)) {
    ctx.addIssue({ code: "custom", path: ["bugLine"], message: "find_bug needs a bugLine inside lines" });
  }
  if (e.kind === "predict_output" && !e.expectedOutput?.trim()) {
    ctx.addIssue({ code: "custom", path: ["expectedOutput"], message: "predict_output needs expectedOutput" });
  }
  if (e.kind === "parsons" && e.lines.length < 2) {
    ctx.addIssue({ code: "custom", path: ["lines"], message: "parsons needs at least 2 lines" });
  }
});
const Body = z.object({ exercise: ExerciseSchema });

// POST /api/sessions/CODE/exercises — teacher approves a (possibly edited) draft into the session. 201 Exercise.
export async function POST(request: Request, ctx: RouteContext<"/api/sessions/[code]/exercises">) {
  const code = (await ctx.params).code.trim().toUpperCase();
  const body = Body.safeParse(await request.json().catch(() => null));
  if (!body.success) {
    return Response.json({ error: "invalid body", details: z.flattenError(body.error) }, { status: 400 });
  }
  try {
    if (!(await getSession(code))) return Response.json({ error: "session not found" }, { status: 404 });
    return Response.json(await addExerciseToSession(code, body.data.exercise), { status: 201 });
  } catch (err) {
    console.error("[api/sessions/exercises]", err);
    return Response.json({ error: "could not save exercise" }, { status: 500 });
  }
}
