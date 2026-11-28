import { z } from "zod";
import { joinSession } from "@/lib/db";

const Body = z.object({
  sessionCode: z.string().trim().min(1).max(32),
  name: z.string().trim().min(1).max(60),
});

// POST /api/join — a student enters their name on /play/<code>. Creates or reuses (same name, case-insensitive)
// their student row in that session. Returns { id, name } (200) or 404 if the session code doesn't exist.
export async function POST(request: Request) {
  const body = Body.safeParse(await request.json().catch(() => null));
  if (!body.success) {
    return Response.json({ error: "invalid body", details: z.flattenError(body.error) }, { status: 400 });
  }
  let student;
  try {
    student = await joinSession(body.data.sessionCode, body.data.name);
  } catch (err) {
    console.error("[api/join]", err);
    return Response.json({ error: "could not join session" }, { status: 500 });
  }
  if (!student) {
    return Response.json({ error: `No class with code ${body.data.sessionCode.toUpperCase()}` }, { status: 404 });
  }
  return Response.json(student);
}
