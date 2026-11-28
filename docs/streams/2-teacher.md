# Stream 2 — Teacher experience (account: B)

Branch: `stream/2-teacher` from `base-v2`.

## Owns
`src/app/(teacher)/**`, `src/components/dashboard/**`, `src/components/teacher/**`

## Consumes
`GET /api/dashboard`, `POST /api/sessions`, `POST /api/sessions/[code]/exercises`, `POST /api/generate`,
`POST /api/options/decision`, `POST /api/insights/refresh` (see CONTRACTS.md; may still be stubs).

## Goal
The teacher sees what they couldn't see without the tool and decides what to do tomorrow. The AI
suggests, the teacher decides. Judging focus: classroom as the unit, teacher in the loop, UX.

## Phases
1. **Create session**: `/teacher/new` — title, pick exercises from the library, "Generate variants"
   (calls /api/generate → preview drafts → teacher approves/edits each → POST to session). Then a big
   projector screen with the join code + QR code (`qrcode` package) and URL.
2. **Live dashboard** `/teacher/[code]`: poll `/api/dashboard` every 5s. Student grid colored by
   `needs` (support / challenge / on_track) with attempts, hints used and last misconception.
   Counters at the top (joined, solved, stuck now).
3. **Student drawer**: click a student → attempt timeline (answers, correct, hints, misconception)
   + diagnosis hypothesis, evidence (links to attempts) and confidence. Wording: "possible", not verdicts.
4. **Class insights**: patterns panel ("8/20 confuse = and ==", example attempts). Options panel: each
   TeacherOption with rationale → Accept / Edit / Dismiss → /api/options/decision. "Refresh insights"
   button (force). "Plan for tomorrow" view listing accepted/edited options, with a copy button.
5. **Polish**: projector mode (bigger type, anonymize names toggle — privacy), empty/loading states,
   nothing breaks when insights are null.

## Acceptance
- With DEMO42 fixtures: grid, drawer, patterns, options and decisions all work.
- No UI element applies an AI suggestion without a teacher click.
- `pnpm lint && pnpm build` pass.

## Log
- Status: not started
### Done
### Next
### Requests for other streams
### Needs a human
