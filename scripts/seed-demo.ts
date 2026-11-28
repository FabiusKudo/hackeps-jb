// Seed the stage demo: session DEMO42 with 20 students and realistic histories (scripts/seed-demo-data.ts).
//   pnpm seed:demo     wipe DEMO42's live data, then insert exercises, session, students, attempts,
//                      diagnoses and a cached insights row. Safe to re-run right before the demo:
//                      timestamps are relative to "now", so the class always looks live.
//   pnpm seed:demo --code REHRSL   same class under another code (prefixed ids) for a rehearsal copy;
//                                  remove it with `pnpm reset:demo --code REHRSL --drop`.
import { attemptToRow, diagnosisToRow, exerciseToRow } from "@/lib/db-mapping";
import { adminClient, resetSession } from "./reset-demo";
import {
  DEMO_CODE,
  DEMO_TITLE,
  buildDemoAttempts,
  buildDemoDiagnoses,
  buildDemoInsights,
  demoExerciseIds,
  demoExercises,
  demoStudents,
} from "./seed-demo-data";

const MISSING = new Set(["42P01", "42703", "PGRST204", "PGRST205"]);

function check(step: string, error: { message: string } | null) {
  if (error) throw new Error(`${step}: ${error.message}`);
}

async function main() {
  const db = adminClient();
  const i = process.argv.indexOf("--code");
  const code = (i >= 0 ? process.argv[i + 1] : DEMO_CODE).toUpperCase();
  const now = Date.now();
  const attempts = buildDemoAttempts(code, now);
  const diagnoses = buildDemoDiagnoses(attempts, code);
  const insights = buildDemoInsights(attempts, diagnoses, code, now);

  await resetSession(db, code);

  check("exercises", (await db.from("exercises").upsert(demoExercises.map(exerciseToRow), { onConflict: "id" })).error);
  console.log(`exercises: upserted ${demoExercises.length}`);

  const session = { code, title: DEMO_TITLE };
  let s = await db.from("sessions").upsert({ ...session, exercise_ids: demoExerciseIds }, { onConflict: "code" });
  if (s.error?.code && MISSING.has(s.error.code)) {
    console.warn("session: sessions.exercise_ids missing (run the latest migration); students will see every exercise");
    s = await db.from("sessions").upsert(session, { onConflict: "code" });
  }
  check("session", s.error);
  console.log(`session: ${code} "${DEMO_TITLE}" → ${demoExerciseIds.join(", ")}`);

  const students = demoStudents(code).map((st) => ({ id: st.id, session_code: code, name: st.name }));
  check("students", (await db.from("students").insert(students)).error);
  console.log(`students: inserted ${students.length}`);

  check("attempts", (await db.from("attempts").insert(attempts.map(attemptToRow))).error);
  const tagged = attempts.filter((a) => a.misconception).length;
  console.log(`attempts: inserted ${attempts.length} (${tagged} wrong + tagged)`);

  check("diagnoses", (await db.from("diagnoses").insert(diagnoses.map(diagnosisToRow))).error);
  console.log(`diagnoses: inserted ${diagnoses.length}`);

  const ins = await db.from("insights").upsert(
    {
      session_code: code,
      data: insights,
      based_on_attempt_count: insights.basedOnAttemptCount,
      updated_at: insights.updatedAt,
    },
    { onConflict: "session_code" },
  );
  if (ins.error?.code && MISSING.has(ins.error.code)) {
    console.warn("insights: table missing (run the latest migration); dashboard options appear after the first refresh");
  } else {
    check("insights", ins.error);
    const summary = insights.patterns.map((p) => `${p.misconception}×${p.studentIds.length}`).join(", ");
    console.log(`insights: ${insights.patterns.length} patterns (${summary}), ${insights.options.length} options`);
  }
  console.log(`\nDone. Teacher: /teacher?session=${code} · Students: /play/${code}`);
}

main().catch((err: unknown) => {
  console.error("seed:demo failed:", err instanceof Error ? err.message : err);
  process.exit(1);
});
