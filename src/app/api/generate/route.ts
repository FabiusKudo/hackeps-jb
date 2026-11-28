import { z } from "zod";
import { generateExercises } from "@/lib/ai/insights";

const Body = z.object({
  concept: z.string().trim().min(1).max(60),
  kind: z.enum(["parsons", "find_bug", "predict_output"]),
  baseExerciseId: z.string().min(1).optional(),
  count: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  language: z.literal("python"),
});

// POST /api/generate — AI exercise drafts. The teacher must review/approve each one (POST /api/sessions/CODE/exercises).
export async function POST(request: Request) {
  const body = Body.safeParse(await request.json().catch(() => null));
  if (!body.success) {
    return Response.json({ error: "invalid body", details: z.flattenError(body.error) }, { status: 400 });
  }
  try {
    return Response.json({ exercises: await generateExercises(body.data) });
  } catch (err) {
    console.error("[api/generate]", err);
    return Response.json({ error: "could not generate exercises" }, { status: 500 });
  }
}
