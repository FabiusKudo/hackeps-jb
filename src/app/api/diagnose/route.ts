import { z } from "zod";
import { diagnoseStudent } from "@/lib/ai/diagnose";

const Body = z.object({ studentId: z.string(), sessionCode: z.string() });

export async function POST(request: Request) {
  const body = Body.safeParse(await request.json().catch(() => null));
  if (!body.success) return Response.json({ error: "invalid body" }, { status: 400 });

  return Response.json(await diagnoseStudent(body.data.sessionCode, body.data.studentId));
}
