# PROCESS.md — agentic dev log

Format: date · agent · task, then what we redirected/rejected/changed and why.

## 2026-11-28 · Claude Code · AI routes (/api/hint, /api/diagnose, /api/patterns)
- Task: implement the 3 routes with OpenAI, model from env OPENAI_MODEL, zod-validated structured outputs,
  server-side check that rejects hints leaking the solution and regenerates.
- Redirected: my first prompt was cut off ("Diagnose reads the student's full…"), so the agent built only
  part of the spec and guessed the rest. I re-sent the full spec; it then made hints structured, made
  OPENAI_MODEL required (removed a hard-coded default) and built /api/patterns.
- Caught during testing: the first smoke test hit a stale server still running on the same port and
  returned old mock data. The agent noticed the missing response header, killed the process and re-ran.
- Changed: the patterns prompt made 6 clusters, mostly single-student. Told it to merge tags that share
  a root error → 3 clusters a teacher can act on (indexing/crash location, copy vs reference, loop placement).
- Kept: always-available fallbacks (fixed safe hints, step-1 tag grouping) so the demo can't crash without a key.

## 2026-11-28 · Claude Code · /api/hint: server-side level, diagnosis-aware, explain-on-correct (8ce2cfc)
- Task: /api/hint takes studentId + sessionCode; compute the level server-side from hints this student
  already used on this exercise; aim the hint with their latest StudentDiagnosis; record every hint so
  attempts/dashboard can show hintsUsed; keep language optional.
- Why: before, the client sent `level`, so a student could skip straight to the strongest hint, and
  hints ignored everything we knew about the student (diagnosis, earlier hints).
- Steered mid-task: while the agent was working I added "if the answer is already correct, don't give a
  fix-hint; ask them to explain why it's correct / what the bug does". It added a server-side grader
  (lib/grade.ts) and an explain-question path that does not count as a hint used.
- Bug found in testing → fixed: find_bug answers are 0-based but the prompt shows 1-based line numbers,
  so the model asked Ana about the wrong line. Prompt now says "picked line 3: <code>".
- Bug found in testing → fixed: with no `language`, one hint came back in German ("same language as the
  exercise title" was too vague). Default is now English; the client should pass the student's language.
- Verified: levels 1→2→3→3 with x-hints-used counting up; seeded counts (Pau starts at level 3); no repeated
  hints; explain path for correct answers (incl. Catalan, trailing whitespace); missing studentId → 400.
- Known limitation: hint and diagnosis store is in memory (resets on restart, not shared across Vercel
  instances) → move to Supabase before the demo.

## 2026-11-28 · Claude Code · Checkpoint 1: Supabase persistence, join flow, live dashboard
- Task: persist sessions/students/attempts/hints/diagnoses in Supabase, students join /play/<code>,
  dashboard shows live joins + attempts within ~5s on Vercel.
- Steered: the agent first planned to merge only main. I had it build on feat/ai-hint-level (live grid +
  /api/attempts already there) and integrate person D's feat/data-supabase (exercises/attempts schema,
  db-mapping, seed) instead of writing a competing 001_init.sql. Result: a follow-up migration only.
- Kept from D: schema, mappers, `db()` client, seed script. Extended: new tables + mappers, the rest of
  db.ts on Supabase, in-memory store removed (doesn't survive Vercel serverless), mock fallback when env
  vars are missing. Fixed D's pnpm-workspace placeholder (`esbuild: set this to true or false`) that broke
  `pnpm install` (and would break Vercel).
- Verified: scripts/simulate-class.mjs (2 students, wrong→right and wrong×2) against a prod build →
  rows in students/attempts/hints, /api/dashboard shows both (on_track / support), rejoin by name reuses
  the row, unknown session → 404. Classify is still a stub → TODO in /api/attempts.
