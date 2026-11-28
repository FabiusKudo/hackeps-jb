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
- Status: not started
