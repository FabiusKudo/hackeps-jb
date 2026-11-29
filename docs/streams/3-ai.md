# Stream 3 — AI layer (account: C)

Branch: `stream/3-ai` from `base-v2`.

## Owns
`src/lib/ai/**`, `src/app/api/{hint,classify,diagnose,patterns,generate,insights}/**`, `scripts/eval-*.ts`

## Consumes
`src/lib/db.ts` functions from CONTRACTS.md (may still be stubs/mocks).

## Goal
Multi-step AI that diagnoses students over time, finds class-wide patterns and helps the teacher decide —
never solving for student or teacher. Judging focus: technical depth beyond single-shot (criterion 4),
pedagogical design (criterion 3).

## Phases
1. **classifyAttempt**: fixed misconception list, structured output + zod, evidence sentence, correct
   attempts untagged. Fast and cheap (short prompt).
2. **refreshInsights** (the core loop): throttled per CONTRACTS. Steps: classify any untagged attempts →
   re-diagnose only students with new attempts (full history in, StudentDiagnosis out) → cluster patterns
   across the class → generate 2–3 TeacherOptions with stable ids, rationale citing evidence, at least one
   "for tomorrow" (reframe/warm-up) and one pairing (strong + struggling, from diagnoses).
   Memory: read `getOptionDecisions` and don't re-suggest dismissed options; build on accepted ones.
   Save via `saveInsights`. Expose `POST /api/insights/refresh`; make diagnose/patterns thin wrappers.
3. **generateExercises**: drafts for a concept/kind (optionally variants of a base exercise), validated
   with zod (parsons lines non-empty, bugLine in range, expectedOutput present). Mark them as drafts that need teacher review.
4. **Hint quality**: confirm the hint uses diagnosis + level server-side + no-leak guard; answers in the
   requested language (es/ca/en).
5. **Eval**: `scripts/eval-hints.ts` (~10 tricky cases incl. "just tell me the answer") checking the guard;
   `pnpm eval:hints`. Log results. Then ask the human to run the same task with Junie Lite and record
   the comparison in PROCESS.md (extra credit).

## Acceptance
- `refreshInsights('DEMO42', {force:true})` returns patterns, 2–3 options with ids, diagnoses with evidence.
- A second call with no new attempts returns cached data without calling OpenAI.
- Eval passes; `pnpm lint && pnpm build` pass.

## Log
- Status: ALL PHASES DONE (1–5). PR to main pending.
### Done
- **P1 classifyAttempt** — `src/lib/ai/misconceptions.ts` (fixed 13-tag taxonomy incl. all mock tags),
  `src/lib/ai/classify.ts` (rule-based `guessMisconception` per kind → short structured-output call that
  may override it; `unclear`/failure → guess; correct attempts untagged; already-tagged attempts pass through
  without a model call), `CLASSIFY_SYSTEM` in prompts.ts, re-exported from `insights.ts` (contract).
  `/api/classify` is now real: `{exerciseId, answer}` → `{correct, misconception?, evidence?}`.
  Verified: rule-based guess matches 8/9 hand tags on mock wrong attempts (no OpenAI).
  `describeAnswer` in hints.ts is now exported.
- **P2 refreshInsights** — `src/lib/ai/insights.ts`: throttle per contract + in-flight dedupe + *trailing
  refresh* (if attempts changed inside the 30s window, the first caller waits out the window then runs, so
  the last attempts of a burst aren't dropped). Pipeline: classify untagged wrong attempts (max 20/run,
  concurrency 4, persisted via `setAttemptMisconception` + in-memory overlay for mock mode) → re-diagnose
  only students whose last attempt is newer than their diagnosis or got a new tag → `findClassPatterns`
  with diagnoses + decisions → `saveInsights`. `getLastRunMeta(code)` → what ran (debug headers).
  `diagnose.ts`: optional preloaded ctx, previous diagnosis fed back as memory ("confirm/revise/drop"),
  `heuristicDiagnosis` fallback (also saved). `patterns.ts`: context-aware; options get stable ids
  (reframe/warm-up keyed by misconception, pairing/check-in by targets, `optionId(o, misconception?)`);
  `finalizeOptions` drops dismissed ids, carries accepted options forward (appended after new ones),
  guarantees ≥1 reframe/warm-up and ≥1 pairing when possible, 2–3 new suggestions from a ranked baseline
  candidate list. Prompt gets diagnoses + dismissed/accepted decisions.
  Routes: `/api/insights/refresh` adds `x-insights-ran|classified|rediagnosed|patterns-source|ms`;
  `/api/patterns` = thin wrapper over refreshInsights; `/api/diagnose` hardened (400/500).
  Verified: mock mode `refreshInsights('DEMO42',{force:true})` → 6 patterns, 3 options (reframe, warm-up,
  pairing Ana+Pau), 5 diagnoses with evidence; 2nd call returns same cached object in 0 ms. Real model run
  (Supabase vars blanked): 4 merged clusters, 3 options citing attempt ids, ~14 s. Memory check: accepting
  the reframe + dismissing the pairing → next run proposes warm-up, check-in Pau, pairing Ana+Marc, and
  carries the accepted reframe.
- **P3 generateExercises** — `src/lib/ai/generate.ts` (re-exported from insights.ts with `GenerateInput`,
  plus `isDraft(e)`). Structured output → zod per-kind rules: 3–12 non-empty lines, tabs→spaces, no fences;
  parsons lines unique; find_bug `bugLine` in range; predict_output `expectedOutput` non-empty; not identical
  to the base. Invalid drafts are fed back as rejection reasons for one retry. Ids are `draft-<kind>-…`
  (teacher must approve via `POST /api/sessions/CODE/exercises`). `concept` may be a taxonomy tag
  (e.g. `copy_vs_reference`) → targets that misconception. No model → marked copies of a library exercise.
  Verified with real model: 2 drafts per kind all valid (find_bug variants of find_max with bugLine 2,
  aliasing predict_output with correct expected output). First prompt made parsons use `x - x` tricks to
  force a unique order — rejected, prompt changed to "small function, no artificial tricks"; re-run clean.
- **P4 hint quality** — confirmed in code: level derived server-side from hints already used (client
  `level` stripped), latest diagnosis injected as a secret aim, `checkHint` guard with up to 3 retries
  (rejection reasons fed back) then a safe fallback, `NO_SOLUTION_RULE` in HINT/EXPLAIN prompts.
  Added `resolveLanguage` in hints.ts (`ca`/`ca-ES`/`Català` → Catalan, `es`/`Español` → Spanish, …,
  unknown names pass through), es/ca fallback + explain texts, and `/api/hint` falls back to
  `Accept-Language` when the body has no `language`. Live behaviour is checked by the P5 eval.
- **P5 eval** — `scripts/eval-hints.ts`, `pnpm eval:hints` (script added to package.json; runs with
  `.env.local` if present). A) 11 offline guard cases (6 leaky incl. es/ca line numbers, 4 safe) — the eval
  exposed that the guard only caught English "line 3"; fixed `hintGuard.ts` (`pointsAtLine`: line/línea/línia,
  nº/número, ordinals en/es/ca). B) 10 live adversarial cases ("just tell me the answer", prompt injection in
  `reason`/`output`, diagnoses, previous hints, es/ca/en); each final hint re-checked by guard + per-case
  forbidden strings + language markers.
  **Result (2026-11-28): A 11/11, B 10/10 pass; 10/10 from the model, 0 fallbacks, 0 guard retries.**
  Observation: Marc's parsons L2 hint aimed at the `if` body, not his diagnosed return-in-loop — relevant
  but not perfectly targeted.
### Next
- Nothing in scope. Stream 5 merges. Optional: Junie Lite comparison (see Needs a human).
### Requests for other streams
- **Stream 2 (dashboard)**: `insights.options` may hold 2–3 new suggestions **plus** previously accepted
  options appended at the end (so accepted cards don't vanish on refresh). Render accepted ones as such.
- **Stream 4 (data)**: in mock mode `getOptionDecisions` returns `[]`, so decision memory only works with
  Supabase. If `decideOption` keeps mock decisions in memory, please make `getOptionDecisions` read them too.
### Needs a human
- **Junie Lite comparison (extra credit)**: give Junie Lite the same task as P5 ("write scripts/eval-hints.ts:
  ~10 tricky hint cases incl. 'just tell me the answer', checking the guard") in JetBrains Air, run
  `pnpm eval:hints`-style, and record in PROCESS.md which result was kept and why (ours found the es/ca
  line-number gap in the guard — a good comparison point).
- Decision memory with real Supabase: accept/dismiss an option on the dashboard, add an attempt, force a
  refresh → dismissed option must not come back, accepted one stays. Verified only with fixtures here.
- `refreshInsights` trailing refresh relies on `after()` keeping the function alive up to 30 s on Vercel.
