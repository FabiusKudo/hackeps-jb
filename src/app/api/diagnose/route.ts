import { z } from "zod";
import { diagnoseStudent } from "@/lib/ai/diagnose";

const Body = z.object({ studentId: z.string().min(1), sessionCode: z.string().trim().min(1) });

// One student's diagnosis over their full attempt history (previous diagnosis fed back in as memory).
export async function POST(request: Request) {
  const body = Body.safeParse(await request.json().catch(() => null));
  if (!body.success) {
    return Response.json({ error: "invalid body", details: z.flattenError(body.error) }, { status: 400 });
  }
  try {
    return Response.json(await diagnoseStudent(body.data.sessionCode.toUpperCase(), body.data.studentId));
  } catch (err) {
    console.error("[api/diagnose]", err);
    return Response.json({ error: "could not diagnose" }, { status: 500 });
  }
}
