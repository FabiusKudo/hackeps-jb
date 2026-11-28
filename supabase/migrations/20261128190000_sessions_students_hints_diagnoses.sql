-- 002: sessions, students, hints, diagnoses, option_decisions + DEMO42 seed.
-- Builds on 20261128164906_init.sql (exercises, attempts). Mirrors src/lib/types.ts (snake_case).
-- Idempotent: safe to paste into the Supabase SQL editor more than once.

-- ── Tables ───────────────────────────────────────────────────────────────────

create table if not exists public.sessions (
  code       text primary key,                  -- e.g. 'DEMO42' (always upper case)
  title      text,
  created_at timestamptz not null default now()
);

create table if not exists public.students (
  id           text primary key default gen_random_uuid()::text,
  session_code text not null references public.sessions (code) on delete cascade,
  name         text not null check (length(btrim(name)) between 1 and 60),
  name_key     text generated always as (lower(btrim(name))) stored, -- rejoin by name reuses the row
  created_at   timestamptz not null default now(),
  unique (session_code, name_key)
);

-- One row per hint actually delivered (hintsUsed = count of these per student+exercise).
create table if not exists public.hints (
  id           uuid primary key default gen_random_uuid(),
  session_code text not null,
  student_id   text not null,
  exercise_id  text not null references public.exercises (id) on delete cascade,
  level        smallint not null check (level between 1 and 3),
  text         text not null,
  created_at   timestamptz not null default now()
);
create index if not exists hints_session_student_exercise_idx
  on public.hints (session_code, student_id, exercise_id, created_at);

-- Diagnosis history (agent memory). The latest row per student is the current one.
create table if not exists public.diagnoses (
  id           uuid primary key default gen_random_uuid(),
  session_code text not null,
  student_id   text not null,
  hypothesis   text not null,
  evidence     text[] not null default '{}',
  confidence   text not null check (confidence in ('low', 'medium', 'high')),
  needs        text not null check (needs in ('support', 'challenge', 'on_track')),
  updated_at   timestamptz not null default now()
);
create index if not exists diagnoses_session_student_updated_idx
  on public.diagnoses (session_code, student_id, updated_at desc);

-- Teacher decisions on AI-proposed options (the AI never writes here; only an explicit teacher action).
create table if not exists public.option_decisions (
  session_code      text not null,
  option_id         text not null,
  status            text not null check (status in ('accepted', 'dismissed')),
  title             text not null,
  body              text not null,
  edited_by_teacher boolean not null default false,
  decided_at        timestamptz not null default now(),
  primary key (session_code, option_id)
);

-- ── Access ───────────────────────────────────────────────────────────────────
-- Only the server (secret key / service_role) touches these tables. RLS on, no anon policies.
alter table public.sessions         enable row level security;
alter table public.students         enable row level security;
alter table public.hints            enable row level security;
alter table public.diagnoses        enable row level security;
alter table public.option_decisions enable row level security;

grant select, insert, update, delete
  on public.sessions, public.students, public.hints, public.diagnoses, public.option_decisions
  to service_role;

-- ── Seed: mock exercises, session DEMO42, mock roster + diagnoses (src/mocks) ──

insert into public.exercises (id, kind, title, concept, language, lines, bug_line, expected_output) values
  ('ex-parsons-sum-evens', 'parsons', 'Sum the even numbers', 'loops', 'python',
   array['def sum_evens(numbers):', '    total = 0', '    for n in numbers:', '        if n % 2 == 0:',
         '            total += n', '    return total'], null, null),
  ('ex-findbug-find-max', 'find_bug', 'Why does find_max crash?', 'indexing', 'python',
   array['def find_max(numbers):', '    best = numbers[0]', '    for i in range(1, len(numbers) + 1):',
         '        if numbers[i] > best:', '            best = numbers[i]', '    return best'], 2, null),
  ('ex-predict-list-alias', 'predict_output', 'What does this print?', 'references', 'python',
   array['a = [1, 2, 3]', 'b = a', 'b.append(4)', 'print(len(a))', 'print(a == b)'], null, E'4\nTrue')
on conflict (id) do nothing;

insert into public.sessions (code, title) values ('DEMO42', 'Demo class')
on conflict (code) do nothing;

insert into public.students (id, session_code, name) values
  ('stu-ana',  'DEMO42', 'Ana'),
  ('stu-marc', 'DEMO42', 'Marc'),
  ('stu-laia', 'DEMO42', 'Laia'),
  ('stu-pau',  'DEMO42', 'Pau'),
  ('stu-nora', 'DEMO42', 'Nora')
on conflict do nothing;

insert into public.diagnoses (session_code, student_id, hypothesis, evidence, confidence, needs, updated_at)
select v.* from (values
  ('DEMO42', 'stu-ana',  'Solid on loops, indexing and references; ready for harder variants.',
   array['att-01', 'att-02', 'att-03'], 'high', 'challenge', timestamptz '2026-11-28 10:14:00+00'),
  ('DEMO42', 'stu-marc', 'Points at the line where the error appears rather than the line that causes it.',
   array['att-04', 'att-06', 'chose line 3 (numbers[i]) instead of the range() line'], 'medium', 'support',
   timestamptz '2026-11-28 10:14:00+00'),
  ('DEMO42', 'stu-laia', 'Thinks `b = a` copies the list, so changes to b don''t affect a.',
   array['att-08', 'att-09', 'predicted len(a) == 3 twice'], 'high', 'support', timestamptz '2026-11-28 10:14:00+00'),
  ('DEMO42', 'stu-pau',  'Unsure which lines belong inside the loop body; also misreads range() bounds.',
   array['att-10', 'att-11', 'att-12', '3 hints used on the Parsons exercise'], 'medium', 'support',
   timestamptz '2026-11-28 10:14:00+00'),
  ('DEMO42', 'stu-nora', 'Fixed the off-by-one after a hint, but treats assignment of lists as copying.',
   array['att-13', 'att-14', 'att-15'], 'low', 'on_track', timestamptz '2026-11-28 10:14:00+00')
) as v(session_code, student_id, hypothesis, evidence, confidence, needs, updated_at)
where not exists (select 1 from public.diagnoses d where d.session_code = v.session_code and d.student_id = v.student_id);
