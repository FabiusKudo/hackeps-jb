# PROCESS.md: agentic development log

How we built this with agents in JetBrains Air, and where humans reviewed, redirected or rejected
their work. **Teammates: fill in the sections marked TODO for your stream.**

Entry format: `### date · agent · stream/task`, then what the agent did, what we redirected, rejected
or changed and **why**, and how we verified it.

## 1. Agents used

| Agent (in Air) | Used for | Who steered |
|---|---|---|
| Claude Code (Opus 5.5) | Stream 4: data, API, demo | TODO |
| Claude Code (Sonnet 5.5) | Stream 2: teacher UI | TODO |
| TODO | Streams 0, 1, 3, 5 | TODO |
| Junie Lite | TODO (comparison task) | TODO |

## 2. Parallel streams protocol

Five streams, one per teammate account, built at the same time from a frozen base (`base-v2`):

| Stream | Area | Branch |
|---|---|---|
| 0 | Contracts + stubs so everything compiles from minute one | `stream/0-base` |
| 1 | Student flow, grading, exercises | `stream/1-student` |
| 2 | Teacher dashboard, session creation | `stream/2-teacher` |
| 3 | AI: classify → diagnose → cluster → options, generation, hint guard | `stream/3-ai` |
| 4 | Supabase, API plumbing, demo data, story | `stream/4-data-demo` |
| 5 | Integration (merge 4 → 3 → 1 → 2) | from `main` |

Rules that made it work ([`docs/PROTOCOL.md`](docs/PROTOCOL.md)): strict **file ownership** (shared
files only via streams 0/5), **frozen contracts** ([`docs/CONTRACTS.md`](docs/CONTRACTS.md)): consume
others' functions even while they're stubs. Each stream's **log is its memory**, so any account can take
over with `/stream <n>` when usage runs out (`/handoff`). Each phase ends with `pnpm lint && pnpm build`
plus acceptance checks before commit + push.

**How integration went (stream 5, 2026-11-28).** Merged 4 → 3 → 1 → 2 into `integration`. The only
textual conflict in four PRs was `package.json` `scripts` (stream 4's `seed:demo`/`reset:demo` vs stream 3's
`eval:hints`), so we kept all three. File ownership meant no code conflicts at all; lint + build stayed green
after every merge. The real integration work came from the logs' *Requests for other streams*: streams
2 and 3 both independently found that mock-mode `getOptionDecisions` returned `[]`, so a dismissed option
came back on the next poll and the AI had no decision memory offline. Fixed in `db.ts` (in-memory decisions
in mock mode) + DEMO42 starts with `mockSessionInsights` so the drawer isn't empty on a fresh server.
End-to-end check on a throwaway session `ITEST` against real Supabase: 2 students join → 4 graded,
tagged attempts → dashboard shows both within one poll → forced refresh (real model, ~20 s, 4 patterns,
3 options) → accept with edit survives the poll → dismiss + refresh: dismissed option not re-proposed,
accepted one carried forward. `ITEST` was then deleted. What the protocol didn't catch: two streams
raised the same request independently. A shared "known issues" list in CONTRACTS would have saved that.

## 3. Reviewed / rejected outputs

### 2026-11-28 · Claude Code · AI routes (/api/hint, /api/diagnose, /api/patterns)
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

### 2026-11-28 · Claude Code · /api/hint: server-side level, diagnosis-aware, explain-on-correct (8ce2cfc)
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

### 2026-11-28 · Claude Code · Checkpoint 1: Supabase persistence, join flow, live dashboard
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

### 2026-11-28 · Claude Code (Opus) · stream 4: data, API plumbing, demo
- Task: replace the in-memory stubs (sessions' exercise lists, insights cache) with Supabase, harden the
  routes to the contract error format, build a 20-student demo class and the demo/pitch docs.
- Conflict noticed: the stream file asked for `POST /api/options/decision` and a misconception called
  `list_aliasing`. CONTRACTS.md says `POST /api/options`, and stream 3's fixed taxonomy calls it
  `copy_vs_reference`. Kept the contract names, so the seeded tags cluster with live AI tags.
- Steered: the shared Supabase didn't have the new migration yet. Instead of letting the dashboard
  crash, db.ts detects "missing table/column" errors, warns once and falls back. Verified on the real
  DB before migrating.
- Held back on purpose: `pnpm seed:demo` wipes DEMO42's live rows in the shared DB, so the agent
  tested it on a throwaway code (`--code S4TEST`, then `reset:demo --drop`) and left the real reseed to
  a human.
- Demo data guard: the seed builder grades every scripted answer with the real `isCorrect` and throws
  if a "wrong + tagged" answer would actually grade correct. That caught nothing this time, but it keeps
  the story honest if exercises change.

## 4. Claude vs Junie: same task, two agents

TODO: task given to both, the prompt, what each produced (diff size, correctness, style), which one
we kept and why. Suggested: the same exercise component, or `gradeAttempt`.

| | Claude Code | Junie Lite |
|---|---|---|
| Task | | |
| Time to first working version | | |
| Bugs found in review | | |
| Kept? Why | | |

## 5. Screenshots

TODO: add to `docs/screenshots/` and link here.
- [ ] Air with several agents running in parallel (one per stream)
- [ ] A diff we rejected or redirected, with the review comment
- [ ] Student phone: hint level 1 → 3, no answer revealed
- [ ] Teacher dashboard: clusters + options, an edited + accepted option
