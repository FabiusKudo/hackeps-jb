import { z } from "zod";
import { createSession } from "@/lib/db";

const Body = z.object({
  title: z.string().trim().min(1).max(120),
  exerciseIds: z.array(z.string().min(1)).max(50),
});

// POST /api/sessions — teacher creates a class session. Returns the Session (201) with its join code.
export async function POST(request: Request) {
  const body = Body.safeParse(await request.json().catch(() => null));
  if (!body.success) {
    return Response.json({ error: "invalid body", details: z.flattenError(body.error) }, { status: 400 });
  }
  try {
    return Response.json(await createSession(body.data), { status: 201 });
  } catch (err) {
    console.error("[api/sessions]", err);
    return Response.json({ error: "could not create session" }, { status: 500 });
  }
}
