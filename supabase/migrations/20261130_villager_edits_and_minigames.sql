-- A villager can be changed at any time. When it is approved, changes to the texts wait in
-- `pending` until the teacher approves them (the approved version stays in the game till then).
-- Choices without free text (pronoun, traits, likes, fear, pet, figure) apply at once.
alter table public.characters add column if not exists pending jsonb;

-- The minigames on the map: best score and plays for each student and game, and the XP given
-- today (there is a daily limit for each game).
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
alter table public.minigame_scores enable row level security;
revoke all on public.minigame_scores from anon, authenticated;
