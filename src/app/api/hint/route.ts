import { z } from "zod";
import { generateHint } from "@/lib/ai/hints";
import { getExercise } from "@/lib/db";

const Body = z.object({
  exerciseId: z.string(),
  answer: z.unknown(),
  level: z.union([z.literal(1), z.literal(2), z.literal(3)]).default(1),
  language: z.string().max(40).optional(), // e.g. "Catalan"; defaults to the exercise's language
});

export async function POST(request: Request) {
  const body = Body.safeParse(await request.json().catch(() => null));
  if (!body.success) return Response.json({ error: "invalid body" }, { status: 400 });

  const exercise = await getExercise(body.data.exerciseId);
  if (!exercise) return Response.json({ error: "exercise not found" }, { status: 404 });

  const { hint, source, rejections } = await generateHint({ ...body.data, exercise });
  return Response.json(hint, {
    headers: { "x-hint-source": source, "x-hint-rejections": String(rejections.length) },
  });
}
