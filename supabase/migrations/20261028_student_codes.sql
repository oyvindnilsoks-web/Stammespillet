-- Login with a student code instead of Feide (for schools that have no Feide set up). The
-- teacher makes a class list in admin; every student gets a code that cannot be guessed. Only
-- a keyed hash of the code is saved, so nobody can read the codes from the database. The
-- student's name is kept in the students table, where the teacher sees it.
create table if not exists public.student_codes (
  user_id text primary key,
  code_hash text not null unique,
  class_name text not null default '',
  disabled boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.student_codes enable row level security;
revoke all on public.student_codes from anon, authenticated;
