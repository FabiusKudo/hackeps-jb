# Stream 1 — Student experience (account: A)

Branch: `stream/1-student` from `base-v2`.

## Owns
`src/app/(student)/**`, `src/components/exercises/**`, `src/components/student/**`, `src/lib/grading.ts`

## Consumes
`POST /api/attempts`, `POST /api/hint`, `GET /api/sessions/[code]` (see CONTRACTS.md; may still be stubs).

## Goal
A student on a phone can join, work through every exercise in the session and get feedback that
teaches. Judging focus: UX & clarity of feedback (criterion 2), real end-to-end teaching (criterion 1).

## Phases
1. **Grading**: `gradeAttempt` for parsons, find_bug (line + optional reason), predict_output
   (normalize whitespace/trailing newline). Add a tiny test script `scripts/test-grading.ts`.
2. **Exercises**: FindBugExercise (tap a line, optionally explain why) and PredictOutputExercise
   (text box). Same look as Parsons. All submit through `POST /api/attempts`.
3. **Session flow**: `/play/[code]` → name → exercise list from `GET /api/sessions/[code]` with progress
   (done / current / locked-free), next/previous, finished screen. Survive refresh (studentId in
   localStorage, wrapped in try/catch).
4. **Hints & feedback**: hint button showing level 1–3 as steps; feedback explains WHAT is wrong
   in kid-friendly words, never the solution. When correct, show the "explain why" question from
   /api/hint and let the student answer (submit as attempt answer field `explanation`).
   Language selector (Español / Català / English) passed as `language` to /api/hint.
5. **Polish**: mobile-first, large tap targets, loading/empty/error states, keyboard and a11y basics.
   Stretch: render Parsons lines as Scratch-style colored blocks (CSS only) — maps to the slides' inspiration.

## Acceptance
- All 3 kinds playable on a 375px-wide screen; attempts appear in `/api/dashboard` (once stream 4 merges).
- Wrong answers never reveal the right one in the UI.
- `pnpm lint && pnpm build` pass.

## Log
- Status: all phases complete — lint clean, build errors are pre-existing in other streams' files

### Done
- **Phase 1** (Grading): `gradeAttempt` fully implemented with kid-friendly `detail` messages for all 3 kinds (parsons/find_bug/predict_output). `scripts/test-grading.ts` — 14/14 tests pass. Files: `src/lib/grading.ts`, `scripts/test-grading.ts`.
- **Phase 2** (Exercises): `FindBugExercise.tsx` (tap a line, optional reason, hint dots, explain-why after correct) and `PredictOutputExercise.tsx` (textarea, hint dots, explain-why). Both submit via `POST /api/attempts`, both have local fallback if server unreachable. Files: `src/components/exercises/FindBugExercise.tsx`, `src/components/exercises/PredictOutputExercise.tsx`.
- **Phase 3** (Session flow): Full `PlayClient.tsx` rewrite — NameEntry → load session from `GET /api/sessions/[code]` (falls back to mocks) → progress bar → exercise list with next/prev nav → finished screen. `studentId`/`name` persisted to localStorage with try/catch. `page.tsx` fixed (removed undefined `PageProps<>` generic, now uses `Promise<{sessionCode}>` directly). Files: `src/app/(student)/play/[sessionCode]/PlayClient.tsx`, `src/app/(student)/play/[sessionCode]/page.tsx`.
- **Phase 4** (Hints & feedback): Hint level dots (3 filled/empty circles + "Hint N of 3") in all 3 exercise components. Language selector (English / Español / Català) in top bar, passed as `language` to `/api/hint`. Explain-why question shown after correct (from `/api/hint mode=explain`, fallback text). Answer submitted as `explanation` field.
- **Phase 5** (Polish): Mobile-first max-w-md layout, large tap targets (py-3), loading spinner, empty-session state, aria roles (`progressbar`, `listbox`, `option`, `group`), `role="alert"` on errors.

### Next
All phases done.

### Requests for other streams
- **Stream 2 (teacher)**: `src/app/(teacher)/teacher/page.tsx` has `PageProps<"/teacher">` TS error (same undefined type). Should fix like stream 1 did for `page.tsx`.
- **Stream 4 (API)**: `src/app/api/sessions/[code]/route.ts` and `src/app/api/sessions/[code]/exercises/route.ts` have `RouteProps` TS errors — same pattern, params type needs updating.

### Needs a human
- Verify on a real 375px device that tap targets are large enough and drag (Parsons) works with touch.
- Confirm `/api/sessions/[code]` returns `{session, exercises}` shape (stream 4 owner: check CONTRACTS.md).
