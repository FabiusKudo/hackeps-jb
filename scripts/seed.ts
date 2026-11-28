// Seed Supabase with the demo class (scripts/demo-class.ts, built on src/mocks). Idempotent.
//   pnpm seed           upsert exercises, session DEMO42, 7 students, attempts, diagnoses
//   pnpm seed --reset   first delete every DEMO42 row (incl. students who joined live), then seed
import { createClient } from "@supabase/supabase-js";
import { attemptToRow, diagnosisToRow, exerciseToRow } from "@/lib/db-mapping";
import { mockExercises } from "@/mocks";
import { DEMO_SESSION, demoAttempts, demoDiagnoses, demoStudents } from "./demo-class";

function check(step: string, error: { message: string } | null) {
  if (error) throw new Error(`${step}: ${error.message}`);
}

async function main() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) throw new Error("NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY must be set (.env.local)");
  const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const code = DEMO_SESSION.code;

  if (process.argv.includes("--reset")) {
    for (const table of ["attempts", "hints", "diagnoses", "option_decisions", "students"]) {
      const { error, count } = await db.from(table).delete({ count: "exact" }).eq("session_code", code);
      check(`reset ${table}`, error);
      console.log(`reset: deleted ${count ?? 0} ${table} rows for ${code}`);
    }
  }

  check("exercises", (await db.from("exercises").upsert(mockExercises.map(exerciseToRow), { onConflict: "id" })).error);
  console.log(`exercises: upserted ${mockExercises.length}`);

  check("session", (await db.from("sessions").upsert(DEMO_SESSION, { onConflict: "code" })).error);
  console.log(`session: ${code} "${DEMO_SESSION.title}"`);

  const students = demoStudents.map((s) => ({ id: s.id, session_code: code, name: s.name }));
  const st = await db.from("students").upsert(students, { onConflict: "id" });
  if (st.error?.code === "23505") {
    throw new Error(`students: a live student already uses one of the demo names in ${code}. Run \`pnpm seed --reset\`.`);
  }
  check("students", st.error);
  console.log(`students: upserted ${students.length}`);

  check("attempts", (await db.from("attempts").upsert(demoAttempts.map(attemptToRow), { onConflict: "id" })).error);
  console.log(`attempts: upserted ${demoAttempts.length}`);

  // diagnoses is a history table (latest row wins): only add one for students who have none yet.
  const existing = await db.from("diagnoses").select("student_id").eq("session_code", code);
  check("diagnoses (read)", existing.error);
  const have = new Set((existing.data ?? []).map((r: { student_id: string }) => r.student_id));
  const missing = demoDiagnoses.filter((d) => !have.has(d.studentId)).map(diagnosisToRow);
  if (missing.length) check("diagnoses", (await db.from("diagnoses").insert(missing)).error);
  console.log(`diagnoses: inserted ${missing.length} (${have.size} students already had one)`);
}

main().catch((err: unknown) => {
  console.error("seed failed:", err instanceof Error ? err.message : err);
  process.exit(1);
});
