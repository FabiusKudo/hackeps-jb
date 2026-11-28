import { z } from "zod";
import { findClassPatterns } from "@/lib/ai/patterns";

const Body = z.object({ sessionCode: z.string() });

export async function POST(request: Request) {
  const body = Body.safeParse(await request.json().catch(() => null));
  if (!body.success) return Response.json({ error: "invalid body" }, { status: 400 });

  const { patterns, options, source } = await findClassPatterns(body.data.sessionCode);
  return Response.json({ patterns, options }, { headers: { "x-patterns-source": source } });
}
