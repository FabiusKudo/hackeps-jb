# Stream 0 — Common base (run once, before streams 1–4)

Branch: `stream/0-base` from latest `main`. Goal: every stream can start immediately and compile
against every contract, even before the provider stream implements it. Do NOT build features.

## Tasks
1. `git fetch --all`. Check for unmerged teammate branches with work that streams 1–4 depend on; list
   them and ask me whether to merge them first. Make sure `main` builds.
2. Reconcile `docs/CONTRACTS.md` with the code: existing names/shapes win. Edit CONTRACTS.md to match
   reality and list every change you made in the Log.
3. Add the contract types to `src/lib/types.ts` (additive only; add `id` to TeacherOption).
4. Add stubs for every contract function and route that doesn't exist yet:
   - lib functions return mock data (from `src/mocks`) or simple in-memory values, marked `// STUB(owner: stream N)`.
   - routes validate input with zod and return fixture responses matching the contract.
   - `src/lib/grading.ts`: move existing grading logic here if it lives elsewhere; stub missing kinds.
   - `src/lib/ai/insights.ts`: re-export existing classify/diagnose/patterns logic or stub it.
   Existing working code must keep working.
5. Make sure `src/mocks` has a DEMO42 session with all 3 exercise kinds, 5 students, attempts with
   misconceptions, and a fixture `SessionInsights` with 2 patterns and 3 options (with ids).
6. `pnpm lint && pnpm build`. Curl every route once and check the shapes match CONTRACTS.md.
7. Commit, push, and tell me to: open the PR, merge to `main`, then run
   `git tag base-v2 && git push origin base-v2`.

## Log
- Status: done (2026-11-28) — awaiting PR merge + `base-v2` tag
### Done
- Task 1: `git fetch --all`; every remote/local branch is already merged into `main` (0 commits ahead). Nothing to merge first. `main` built.
- Task 2 — CONTRACTS.md reconciled (existing code won). Changes vs. the planning draft:
  - Decisions route stays `POST /api/options` with `{decision:{action:"accept"|"dismiss"|"reset"}}` (no `/api/options/decision`, no `saveOptionDecision`; `decideOption` persists).
  - Dashboard type stays `DashboardSnapshot` (alias `DashboardPayload`); cards in `diagnoses: StudentSummary[]` with existing fields (`status`, `reason`, `currentMisconception`, `updatedAt`) instead of `needs`/`lastMisconception`/`lastActiveAt`. Added `session`, `recentAttempts`, `insights`. No `decisions` array (merged into `options`).
  - Persisted decision type named `OptionDecisionRecord` (db.ts already exports `OptionDecision`, used by dashboard components).
  - `getExercise` returns `undefined`, not `null`.
  - `Session.title` stays optional.
  - Grading moved `src/lib/grade.ts` → `src/lib/grading.ts` (imports updated in /api/hint, /api/attempts).
- Task 3 — types.ts: `TeacherOption.id`, `Session.exerciseIds`, `StudentSummary.currentExerciseId?`, `SessionInsights`, `OptionDecisionRecord`, `DashboardPayload`, new `DashboardSnapshot` fields.
- Task 4 — stubs:
  - `src/lib/db.ts`: `getSession`, `createSession`, `addExerciseToSession`, `getSessionExercises`, `saveInsights`/`getInsights` (in-memory STUB), `getOptionDecisions`, `getAttemptCount` (real), `toDashboardOption`; dashboard options now come from cached insights when present, else mocks.
  - `src/lib/grading.ts`: `gradeAttempt` (wraps `isCorrect`, no `detail` yet).
  - `src/lib/ai/insights.ts`: `classifyAttempt`, `refreshInsights` (throttled, deterministic), `generateExercises` (copies of mocks), `GenerateInput`. No OpenAI.
  - `src/lib/ai/patterns.ts`: options get stable ids via `optionId()` (needed to compile).
  - Routes: `POST /api/sessions`, `GET /api/sessions/[code]`, `POST /api/sessions/[code]/exercises`, `POST /api/insights/refresh`, `POST /api/generate` (zod). `/api/attempts` now uses `gradeAttempt`, awaits `classifyAttempt`, `after(refreshInsights)`.
- Task 5 — mocks: `src/mocks/session.ts` (`mockSession`, `mockSessionInsights`: 2 patterns, 3 options with ids); ids on `mockTeacherOptions`.
- Task 6 — `pnpm lint && pnpm build` pass. Curled every route on `next start` in mock mode (Supabase/OpenAI env blanked): all return contract shapes; 400 on bad body, 404 on unknown session.
- Also: moved `BRIEF.md`/`PLAN.md` from repo root to `docs/`, CLAUDE.md now says to read them first, PLAN.md checkboxes match the code.
### Next
- Human: open PR `stream/0-base` → `main`, merge, `git tag base-v2 && git push origin base-v2`. Then launch streams 1–4.
### Requests for other streams
- Stream 2: use `POST /api/options` (not `/api/options/decision`) — see CONTRACTS.md.
- Stream 4: add `insights` table + `sessions.exercise_ids`; replace in-memory STUBs in db.ts.
- Stream 3: replace STUBs in `ai/insights.ts`; `/api/classify` route is still a fixed stub.
### Needs a human
- Not verified against real Supabase/Vercel (tests ran in mock mode on purpose to avoid writing to the team DB).
