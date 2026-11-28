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
- Status: not started
### Done
### Next
### Requests for other streams
### Needs a human
