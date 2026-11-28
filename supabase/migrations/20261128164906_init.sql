-- 001_init: exercises + attempts. Mirrors src/lib/types.ts (snake_case).

create table public.exercises (
                                  id              text primary key,
                                  kind            text not null check (kind in ('parsons', 'find_bug', 'predict_output')),
                                  title           text not null,
                                  concept         text not null,
                                  language        text not null check (language in ('python', 'javascript')),
  lines           text[] not null,
  bug_line        integer check (bug_line >= 0),   -- find_bug, 0-based index into lines
  expected_output text,                             -- predict_output
  created_at      timestamptz not null default now()
);

create table public.attempts (
                                 id            text primary key default gen_random_uuid()::text,
                                 exercise_id   text not null references public.exercises (id) on delete cascade,
                                 student_id    text not null,
                                 session_code  text not null,
                                 answer        jsonb not null,
                                 correct       boolean not null,
                                 hints_used    integer not null default 0 check (hints_used >= 0),
                                 misconception text,                               -- set by /api/classify
                                 created_at    timestamptz not null default now()
);

create index attempts_session_student_created_idx
    on public.attempts (session_code, student_id, created_at);

-- RLS: server uses the secret key (bypasses RLS). Clients may only read attempts (live dashboard).
alter table public.exercises enable row level security;
alter table public.attempts  enable row level security;

create policy "attempts are readable"
  on public.attempts for select
                                    to anon, authenticated
                                    using (true);

-- Realtime for the live class dashboard.
alter publication supabase_realtime add table public.attempts;
