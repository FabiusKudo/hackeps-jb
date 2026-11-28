// Seed Supabase with src/mocks. Idempotent (upsert on id). Run: pnpm seed
import { createClient } from "@supabase/supabase-js";
import { attemptToRow, exerciseToRow } from "@/lib/db-mapping";
import { mockAttempts, mockExercises } from "@/mocks";

async function main() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) throw new Error("NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY must be set (.env.local)");
  const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

  const ex = await db.from("exercises").upsert(mockExercises.map(exerciseToRow), { onConflict: "id" });
  if (ex.error) throw new Error(`exercises: ${ex.error.message}`);
  console.log(`exercises: upserted ${mockExercises.length}`);

  const at = await db.from("attempts").upsert(mockAttempts.map(attemptToRow), { onConflict: "id" });
  if (at.error) throw new Error(`attempts: ${at.error.message}`);
  console.log(`attempts: upserted ${mockAttempts.length}`);
}

main().catch((err: unknown) => {
  console.error("seed failed:", err instanceof Error ? err.message : err);
  process.exit(1);
});
