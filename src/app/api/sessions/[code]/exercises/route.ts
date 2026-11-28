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
});
const Body = z.object({ exercise: ExerciseSchema });

// POST /api/sessions/CODE/exercises — teacher approves a (possibly edited) draft into the session. 201 Exercise.
export async function POST(request: Request, ctx: RouteContext<"/api/sessions/[code]/exercises">) {
  const { code } = await ctx.params;
  const body = Body.safeParse(await request.json().catch(() => null));
  if (!body.success) {
    return Response.json({ error: "invalid body", details: z.flattenError(body.error) }, { status: 400 });
  }
  if (!(await getSession(code))) return Response.json({ error: "session not found" }, { status: 404 });
  try {
    return Response.json(await addExerciseToSession(code, body.data.exercise), { status: 201 });
  } catch (err) {
    console.error("[api/sessions/exercises]", err);
    return Response.json({ error: "could not save exercise" }, { status: 500 });
  }
}
