# Demo checklist (laptop + 2–3 phones, ~5 min)

Roles: **Presenter** (laptop on the projector, teacher view) · **Phone A** "Marta" (gets stuck, then
recovers) · **Phone B** "Leo" (strong) · optional **Phone C** (joins live to show the counter move).

## T–30 min: setup

| # | Step | Expected result |
|---|---|---|
| 1 | Vercel production URL opens on the laptop and on every phone (same Wi-Fi or 4G) | Home page loads in < 2 s |
| 2 | Supabase: all migrations in `supabase/migrations/` have been run (latest: `20261128200000_insights_session_exercises.sql`) | SQL editor: tables `insights` and column `sessions.exercise_ids` exist |
| 3 | Vercel env vars: `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `OPENAI_API_KEY`, `OPENAI_MODEL` (Production + Preview) | Redeploy done after any change |
| 4 | `pnpm seed:demo` (from a laptop with `.env.local`) | Prints `students: inserted 20`, `attempts: inserted 79`, `insights: 3 patterns (off_by_one×7, assign_vs_compare×5, copy_vs_reference×5), 3 options` |
| 5 | Open `/teacher?session=DEMO42` | 20 cards: 9 support (red), 7 on track, 4 challenge. Patterns panel: off_by_one 7 · assign_vs_compare 5 · copy_vs_reference 5. 3 options (reframe range(), = vs == warm-up, pair Ana+Jordi) |
| 6 | Reload the page | Same data (it comes from the DB, not memory) |
| 7 | Phones: open `/play/DEMO42`, **don't join yet**. Bookmark it | Name screen |
| 8 | Rehearse once on a copy: `pnpm seed:demo --code REHRSL`, play through, then `pnpm reset:demo --code REHRSL --drop` | Nothing touches DEMO42 |
| 9 | Right before going on stage: `pnpm seed:demo` again | Timestamps are "the last 25 min" again |

**Fallbacks**: no OpenAI → hints are safe fixed questions and tags are rule-based (still works).
Supabase down → nothing persists; switch to the backup screen recording. Phone Wi-Fi fails → use 4G or the laptop's second browser window.

## Live script

| # | Who | Action | Expected result (say it out loud) |
|---|---|---|---|
| 1 | Presenter | Show the dashboard for DEMO42 | "A class of 20, 25 minutes in. Before reading a single answer, I can see 9 need support and 3 mistakes repeat." |
| 2 | Presenter | Click a red card, e.g. **Jordi** | Drawer: 3 wrong answers on find_max, hypothesis "Reads range(1, len(numbers) + 1) as stopping at the last element…", confidence *high*, evidence = attempt ids |
| 3 | Phone A | Join as "Marta" | Within 5 s a new card **Marta** appears on the dashboard (on track, "Joined, no answers yet") |
| 4 | Phone B | Join as "Leo", solve the Parsons exercise correctly | Leo's card shows 1/1 correct. Leo gets an "explain why it works" question, not just "correct" |
| 5 | Phone A | Find the bug on **find_max**: tap line 4 `if numbers[i] > best:` (wrong) | Kind feedback ("not quite"), no answer revealed. The dashboard shows Marta's attempt within 5 s, tagged off_by_one / symptom_not_cause |
| 6 | Phone A | Tap **Hint** three times | Level 1 (vague question) → 2 → 3 (strong nudge about the last index). **None show the corrected line** |
| 7 | Phone A | Tap the right line, `for i in range(1, len(numbers) + 1):` | Correct. Then the "explain why" question appears |
| 8 | Phone A | Count_tens: tap line 4 `if s == 10:` twice (wrong) | Dashboard: Marta is now in the assign_vs_compare cluster (6 students), card turns red after 2 wrong in a row |
| 9 | Presenter | Wait ~30 s (or press **Refresh insights**) | Patterns update. Marta gets her own diagnosis. The options may change; ids stay stable |
| 10 | Presenter | Options: **Edit** "2-minute warm-up: = or == ?" (change the wording), **Accept** it. **Dismiss** the pairing | Option shows *accepted · edited*. Reload: the decision is still there. After the next refresh the dismissed pairing is **not** suggested again |
| 11 | Presenter | `/teacher/new`: "Generate variants" for concept `equality`, kind find_bug | 1–3 drafts appear as **drafts**. Edit one line and approve it. Unapproved drafts are never saved |
| 12 | Phone C | Refresh `/play/<new code>` or DEMO42 | The approved exercise is in the list (last) |
| 13 | Presenter | Close on "Plan for tomorrow" (accepted options) | "The AI gave me evidence and options. I made the call." |

## Reset after the demo
`pnpm reset:demo` (wipes DEMO42's live data; exercises stay) and then `pnpm seed:demo` for the next run.
