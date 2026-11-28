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
- Status: ALL PHASES DONE (1-5). Ready for PR to main.
### Done
- Pre-existing on base: `StudentGrid`, `ClassPatternsPanel`, `TeacherOptionsPanel`, `TeacherDashboard` (polls 5s + realtime, decisions via `POST /api/options`), `/teacher?session=CODE`. Phases 2 and 4 need extending, not rewriting.
- Phase 1: `/teacher/new` (`src/app/(teacher)/teacher/new/page.tsx`), `components/teacher/NewSession.tsx` (library picker, generate drafts via `/api/generate`, create via `/api/sessions`, then POST each approved draft to `/api/sessions/CODE/exercises`), `DraftCard.tsx` (edit + approve; unapproved drafts are never saved), `JoinScreen.tsx` (projector: big code + QR + URL).
- Added `/teacher/[code]` dashboard route (reuses `TeacherDashboard`) so JoinScreen's link works. Dependencies added: `qrcode`, `@types/qrcode`.
- Verified: `pnpm lint && pnpm build` pass.
- Phase 2: `components/dashboard/ClassCounters.tsx` (joined, solved at least one, stuck now, attempts) wired into `TeacherDashboard`; session title in header. Existing grid + 5s poll + realtime already covered the rest. Verified on DEMO42 via `next start` (page renders, `/api/dashboard` ok); lint+build pass.
- Phase 3: `components/dashboard/StudentDrawer.tsx` (opens from the name button on a student card in `StudentGrid`; Esc/backdrop closes): possible-explanation block (hypothesis, confidence, evidence linking to attempts by id), attempt timeline from `snapshot.recentAttempts` (answer, correct, hints, misconception). Falls back to the card `reason` when `insights` is null. Lint+build pass; /teacher/DEMO42 serves 200 and the API has 15 recent attempts. Drawer click-through not tested in a browser.
- Phase 4: Accept/Edit/Dismiss/Undo already existed in `TeacherOptionsPanel` (post to `/api/options`). Added "Refresh insights" button (POST `/api/insights/refresh` with force, then re-fetch dashboard) and `components/dashboard/PlanForTomorrow.tsx` (accepted/edited options only, copy-to-clipboard). Checked with `next start` on DEMO42: refresh fills `insights`, accept via `/api/options` returns the edited option. UI clicks not tested in a browser; lint+build pass.
- Phase 5: in `TeacherDashboard` header: "Projector mode" (CSS zoom 1.35), "Hide names" (students become "Student N", and real names are also scrubbed from AI-written option titles/bodies and card reasons; drawer, patterns, plan and copy text use the scrubbed view), "New session" link to `/teacher/new`. Null insights is safe (drawer falls back to card reason, empty option/pattern states). lint+build pass; scrub helper tested in node; toggles not clicked in a browser.
### Next
- Nothing left in this stream. Integration (stream 5): verify toggles and the full flow with real stream 3/4 code.
### Requests for other streams
- Stream 4: without Supabase env vars `getOptionDecisions` returns `[]`, so decisions are not stored; `decideOption` answers 200 but the next `GET /api/dashboard` shows the option as `proposed` again (the card flips back on the next 5s poll). Please keep decisions in memory in mock mode too.
- Streams 3/4: on a fresh server `GET /api/dashboard?session=DEMO42` returns `insights: null`, so the drawer shows no hypothesis for the demo until `refreshInsights` runs (or the in-memory stub is seeded with `mockSessionInsights`).
- Stream file says `/api/options/decision`; CONTRACTS says `POST /api/options`. Using the latter.
### Needs a human
- Manual check of `/teacher/new` with the real `generateExercises` once stream 3 replaces the stub; scan the QR on a phone.
