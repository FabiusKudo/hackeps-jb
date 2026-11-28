import type { Hint } from "@/lib/types";

// Stub: returns a fixed mock hint.
export async function POST() {
  const hint: Hint = {
    level: 1,
    text: "What value does each variable hold the first time this line runs?",
  };
  return Response.json(hint);
}
