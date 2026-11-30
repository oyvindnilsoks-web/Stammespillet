-- The whole database of the game, for a new Supabase project. Run it once (the SQL editor in
-- Supabase, or the Supabase connection in Claude Code). It is the same as all the files in
-- supabase/migrations put together, and can be run again without harm.
--
-- Safety: every table has row level security switched on, with no policies, and the browser
-- roles (anon and authenticated) have no rights at all. Everything goes through the server
-- functions with the service key. Nothing is readable from the browser, not even with the
-- public key. Never add a policy or a grant to a table here without a good reason.

-- ---- the villages and the villagers ----

create table if not exists public.tribes (
  id text primary key,
  name text not null,
  territory jsonb not null default '{}'::jsonb,
  resource text not null default '',
  culture text not null default '',
  relations jsonb not null default '{}'::jsonb,
  image text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  population integer,
  status text not null default 'approved' check (status in ('pending', 'approved', 'rejected', 'archived')),
  charter jsonb not null default '{}'::jsonb,
  charter_type text not null default 'village' check (charter_type in ('village', 'shadow')),
  submitted_by text,
  source_lang text not null default 'en' check (source_lang in ('en', 'no')),
  charter_original jsonb,
  join_code text
);
create index if not exists tribes_submitted_by_idx on public.tribes (submitted_by);
create unique index if not exists tribes_join_code_key on public.tribes (join_code) where join_code is not null;

create table if not exists public.characters (
  id text primary key,
  name text not null,
  tribe_id text not null references public.tribes (id) on delete cascade,
  role text not null default '',
  strengths text[] not null default '{}'::text[],
  weaknesses text[] not null default '{}'::text[],
  goal text not null default '',
  description text not null default '',
  image text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  student_name text,
  status text not null default 'approved' check (status in ('pending', 'approved', 'rejected', 'archived')),
  charter jsonb not null default '{}'::jsonb,
  submitted_by text,
  source_lang text not null default 'en' check (source_lang in ('en', 'no')),
  charter_original jsonb,
  sprite smallint,
  pending jsonb
);
create index if not exists characters_tribe_id_idx on public.characters (tribe_id);
create index if not exists characters_submitted_by_idx on public.characters (submitted_by);

create table if not exists public.scenes (
  id text primary key,
  title text not null default '',
  tribe_id text references public.tribes (id) on delete set null,
  text text not null default '',
  image text,
  choices jsonb not null default '[]'::jsonb,
  is_ending boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  plot text not null default 'main'
);
create index if not exists scenes_tribe_id_idx on public.scenes (tribe_id);

create table if not exists public.media (
  id uuid primary key default gen_random_uuid(),
  tribe_id text references public.tribes (id) on delete cascade,
  character_id text references public.characters (id) on delete cascade,
  kind text not null check (kind in ('shield', 'drawing', 'song', 'image', 'other')),
  title text not null default '',
  body text not null default '',
  storage_path text,
  mime_type text,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  constraint media_owner_check check ((tribe_id is null) <> (character_id is null))
);
create index if not exists media_tribe_id_idx on public.media (tribe_id);
create index if not exists media_character_id_idx on public.media (character_id);

-- ---- the students, their progress and what they have not sent yet ----

create table if not exists public.settings (
  key text primary key,
  value jsonb not null
);

create table if not exists public.students (
  user_id text primary key,
  display_name text,
  is_admin boolean not null default false,
  created_at timestamptz not null default now(),
  last_login timestamptz
);

-- Login with a student code (the class list in admin). Only a keyed hash of the code is saved.
create table if not exists public.student_codes (
  user_id text primary key,
  code_hash text not null unique,
  class_name text not null default '',
  disabled boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.progress (
  feide_id text primary key,
  chosen_character text references public.characters (id) on delete set null,
  current_scene text references public.scenes (id) on delete set null,
  flags jsonb not null default '{}'::jsonb,
  visited_tribes text[] not null default '{}'::text[],
  last_saved timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table if not exists public.drafts (
  owner_id text not null,
  kind text not null check (kind in ('village', 'villager')),
  ref_id text not null,
  content jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (owner_id, kind, ref_id)
);

create table if not exists public.village_members (
  tribe_id text not null references public.tribes (id) on delete cascade,
  user_id text not null,
  joined_at timestamptz not null default now(),
  primary key (tribe_id, user_id)
);

-- ---- the village council ----

create table if not exists public.councils (
  tribe_id text primary key references public.tribes (id) on delete cascade,
  government text not null default '',
  god text not null default '',
  laws text not null default '',
  allies text[] not null default '{}'::text[],
  enemies text[] not null default '{}'::text[],
  source_lang text not null default 'en',
  original jsonb,
  updated_by text,
  updated_at timestamptz not null default now(),
  leader_character_id text references public.characters (id) on delete set null,
  leader_user text
);

create table if not exists public.council_sessions (
  tribe_id text primary key references public.tribes (id) on delete cascade,
  started_at timestamptz not null default now(),
  started_by text
);

create table if not exists public.council_proposals (
  id bigint generated always as identity primary key,
  tribe_id text not null,
  kind text not null check (kind in ('council', 'land')),
  payload jsonb not null default '{}'::jsonb,
  proposed_by text not null,
  votes jsonb not null default '{}'::jsonb,
  status text not null default 'open' check (status in ('open', 'passed', 'rejected', 'expired')),
  note text not null default '',
  created_at timestamptz not null default now(),
  closes_at timestamptz not null,
  resolved_at timestamptz
);
create index if not exists council_proposals_tribe_idx on public.council_proposals (tribe_id, created_at desc);
create unique index if not exists council_proposals_one_open on public.council_proposals (tribe_id) where status = 'open';

-- ---- who is where ----

create table if not exists public.presence (
  user_id text primary key,
  tribe_id text references public.tribes (id) on delete cascade,
  seen_at timestamptz not null default now(),
  fx double precision,
  fy double precision,
  look smallint
);

create table if not exists public.online (
  user_id text primary key,
  seen_at timestamptz not null default now()
);

-- ---- the world: poison, shields, land ----

create table if not exists public.world_state (
  id text primary key default 'main',
  poison text not null default '',
  step integer not null default 0,
  paused boolean not null default true,
  speed_minutes integer not null default 10,
  win_percent integer not null default 60,
  school_hours_only boolean not null default true,
  result text not null default '',
  last_step_at timestamptz,
  cleansed jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  shields jsonb not null default '{}'::jsonb,
  owners text not null default '',
  owner_ids jsonb not null default '[]'::jsonb,
  anchors jsonb not null default '{}'::jsonb
);

create table if not exists public.territory_claims (
  id bigint generated always as identity primary key,
  tribe_id text not null,
  user_id text not null,
  cx integer not null,
  cy integer not null,
  radius integer not null,
  cells integer not null,
  created_at timestamptz not null default now()
);
create index if not exists territory_claims_tribe_idx on public.territory_claims (tribe_id, created_at desc);

create table if not exists public.land_claims (
  id bigint generated always as identity primary key,
  claimant text not null,
  target text not null,
  cells jsonb not null default '[]'::jsonb,
  proposed_by text not null,
  status text not null default 'awaiting' check (status in ('awaiting', 'battle', 'transferred', 'kept')),
  note text not null default '',
  scores jsonb not null default '{"claimant": {}, "target": {}}'::jsonb,
  created_at timestamptz not null default now(),
  respond_by timestamptz not null,
  battle_ends timestamptz,
  resolved_at timestamptz
);
create index if not exists land_claims_open_idx on public.land_claims (status);
create index if not exists land_claims_tribes_idx on public.land_claims (claimant, target, created_at desc);

-- ---- battles, XP, artifacts, talk ----

create table if not exists public.duels (
  id uuid primary key default gen_random_uuid(),
  challenger text not null,
  opponent text,
  status text not null default 'open' check (status in ('open', 'done', 'cancelled')),
  questions jsonb not null,
  a_score integer,
  a_ms integer,
  b_score integer,
  b_ms integer,
  a_started_at timestamptz not null default now(),
  b_started_at timestamptz,
  winner text,
  a_seen boolean not null default false,
  created_at timestamptz not null default now(),
  finished_at timestamptz,
  direct boolean not null default false
);
create index if not exists duels_challenger_idx on public.duels (challenger);
create index if not exists duels_opponent_idx on public.duels (opponent);

create table if not exists public.xp (
  user_id text primary key,
  xp integer not null default 0,
  wins integer not null default 0,
  losses integer not null default 0,
  draws integer not null default 0,
  updated_at timestamptz not null default now()
);

create table if not exists public.quest_xp (
  user_id text not null,
  quest_id text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, quest_id)
);

create table if not exists public.artifacts (
  id uuid primary key default gen_random_uuid(),
  owner text not null,
  name text not null,
  description text not null default '',
  storage_path text not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  rank_required integer not null default 1 check (rank_required >= 1 and rank_required <= 20),
  created_at timestamptz not null default now()
);
create index if not exists artifacts_owner_idx on public.artifacts (owner);

create table if not exists public.chat_messages (
  id bigint generated always as identity primary key,
  from_user text not null,
  to_user text not null,
  phrase text not null,
  seen boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists chat_messages_to_idx on public.chat_messages (to_user, seen);
create index if not exists chat_messages_pair_idx on public.chat_messages (from_user, to_user, created_at desc);

-- ---- the minigames on the map ----

create table if not exists public.minigame_scores (
  user_id text not null,
  game text not null,
  best integer not null default 0,
  plays integer not null default 0,
  xp_day date,
  xp_today integer not null default 0,
  last_at timestamptz,
  primary key (user_id, game)
);
create index if not exists minigame_scores_game_idx on public.minigame_scores (game, best desc);

-- ---- the Clan Lexicon ----

create table if not exists public.lexicon_entries (
  id text primary key,
  kind text not null check (kind in ('village', 'bio', 'history')),
  ref_id text,
  title text not null default '',
  body text not null default '',
  position integer not null default 0,
  source_updated_at timestamptz,
  updated_at timestamptz not null default now(),
  title_no text,
  body_no text,
  no_updated_at timestamptz
);
create index if not exists lexicon_entries_kind_idx on public.lexicon_entries (kind, position);

-- ---- close everything for the browser ----

do $$
declare
  t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
end $$;

-- ---- the place for pictures and drawings ----
-- Public to read (the pictures have unguessable names), written only by the server.

insert into storage.buckets (id, name, public, file_size_limit)
values ('media', 'media', true, 52428800)
on conflict (id) do nothing;
