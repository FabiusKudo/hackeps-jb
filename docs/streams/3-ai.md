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
- Status: phase 1 done (classify)
### Done
- **P1 classifyAttempt** — `src/lib/ai/misconceptions.ts` (fixed 13-tag taxonomy incl. all mock tags),
  `src/lib/ai/classify.ts` (rule-based `guessMisconception` per kind → short structured-output call that
  may override it; `unclear`/failure → guess; correct attempts untagged; already-tagged attempts pass through
  without a model call), `CLASSIFY_SYSTEM` in prompts.ts, re-exported from `insights.ts` (contract).
  `/api/classify` is now real: `{exerciseId, answer}` → `{correct, misconception?, evidence?}`.
  Verified: rule-based guess matches 8/9 hand tags on mock wrong attempts (no OpenAI).
  `describeAnswer` in hints.ts is now exported.
### Next
- P2 refreshInsights core loop.
### Requests for other streams
### Needs a human
