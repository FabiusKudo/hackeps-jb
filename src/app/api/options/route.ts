import { z } from "zod";
import { decideOption } from "@/lib/db";

const Body = z.object({
  sessionCode: z.string().trim().min(1).max(32).transform((s) => s.toUpperCase()),
  optionId: z.string().min(1),
  decision: z.discriminatedUnion("action", [
    z.object({
      action: z.literal("accept"),
      title: z.string().trim().min(1).max(200).optional(),
      body: z.string().trim().min(1).max(2000).optional(),
    }),
    z.object({ action: z.literal("dismiss") }),
    z.object({ action: z.literal("reset") }),
  ]),
});

// POST /api/options — a teacher accepts (optionally edited), dismisses, or undoes an AI option.
export async function POST(request: Request) {
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: "invalid body", details: z.flattenError(parsed.error) }, { status: 400 });
  }
  const { sessionCode, optionId, decision } = parsed.data;
  let option;
  try {
    option = await decideOption(sessionCode, optionId, decision);
  } catch (err) {
    console.error("[api/options]", err);
    return Response.json({ error: "could not save decision" }, { status: 500 });
  }
  if (!option) return Response.json({ error: "option not found" }, { status: 404 });
  return Response.json(option);
}
