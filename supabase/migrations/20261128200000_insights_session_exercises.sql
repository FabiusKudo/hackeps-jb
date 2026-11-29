-- 003: AI insights cache + ordered session exercises (docs/CONTRACTS.md "Tables").
-- Builds on 20261128190000_sessions_students_hints_diagnoses.sql. Idempotent: safe to paste into the
-- Supabase SQL editor more than once. Until it runs, src/lib/db.ts falls back gracefully
-- (insights in memory, every library exercise in each session).

-- ── sessions.exercise_ids: the ordered exercise list a student plays ─────────
alter table public.sessions
  add column if not exists exercise_ids text[] not null default '{}';

-- ── insights: latest cached output of refreshInsights() per session ──────────
-- One row per session (overwritten on each refresh). `data` is the full SessionInsights JSON
-- (patterns, options with stable ids, diagnoses). The dashboard only ever reads this row.
create table if not exists public.insights (
  session_code           text primary key,
  data                   jsonb not null,
  based_on_attempt_count integer not null default 0 check (based_on_attempt_count >= 0),
  updated_at             timestamptz not null default now()
);

alter table public.insights enable row level security;
grant select, insert, update, delete on public.insights to service_role;

-- Option decisions are keyed by session; make "decisions for a session" cheap.
create index if not exists option_decisions_session_idx on public.option_decisions (session_code);

-- ── Demo exercise for assign_vs_compare (= vs ==) ────────────────────────────
insert into public.exercises (id, kind, title, concept, language, lines, bug_line, expected_output) values
  ('ex-findbug-count-tens', 'find_bug', 'Why does count_tens always return 0?', 'equality', 'python',
   array['def count_tens(scores):', '    count = 0', '    for s in scores:', '        if s == 10:',
         '            count == count + 1', '    return count'], 4, null)
on conflict (id) do nothing;

-- DEMO42 plays the four demo exercises in teaching order (only if not set yet).
update public.sessions
   set exercise_ids = array['ex-parsons-sum-evens', 'ex-findbug-find-max', 'ex-findbug-count-tens', 'ex-predict-list-alias']
 where code = 'DEMO42' and exercise_ids = '{}';
