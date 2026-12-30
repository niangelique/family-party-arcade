-- ============================================================================
-- FAMILY PARTY ARCADE — SUPABASE POSTGRESQL SCHEMA + STRICT RLS + REALTIME
-- Copy and paste this entire file into Supabase -> SQL Editor -> Run!
-- ============================================================================

create extension if not exists "pgcrypto";

create table if not exists public.games (
  id text primary key check (id in ('raffle', 'do_not_copy', 'guess_the_song')),
  name text not null,
  description text not null,
  default_config jsonb not null default '{}'::jsonb
);

insert into public.games (id, name, description, default_config) values
  ('raffle', 'Raffle Racing', 'Pixel duck derby with server-randomized winner.', '{"useAllParticipants": true, "excludePreviousWinners": true}'::jsonb),
  ('do_not_copy', 'Do Not Copy the Host!', 'Pick any option except what the host secretly chose.', '{"rounds": 5, "timeLimit": 15, "points": 1, "choices": ["ROCK", "PAPER", "SCISSORS"]}'::jsonb),
  ('guess_the_song', 'Guess the Song', 'Identify songs from audio clips or text clues.', '{"questions": 8, "timeLimit": 25, "points": 1, "format": "multiple_choice", "allowRepeats": false}'::jsonb)
on conflict (id) do nothing;

create table if not exists public.parties (
  id uuid primary key default gen_random_uuid(),
  room_code text not null unique,
  title text not null default 'Family Reunion Party',
  status text not null default 'lobby' check (status in ('not_started', 'lobby', 'ongoing', 'finished')),
  current_game text not null default 'none' check (current_game in ('none', 'raffle', 'do_not_copy', 'guess_the_song')),
  active_session_id uuid,
  show_leaderboard boolean not null default false,
  audio_muted boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_parties_room_code on public.parties(room_code);

create table if not exists public.participants (
  id uuid primary key default gen_random_uuid(),
  party_id uuid not null references public.parties(id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 28),
  avatar_seed int not null default floor(random() * 1000)::int,
  is_connected boolean not null default true,
  joined_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);
create index if not exists idx_participants_party on public.participants(party_id);

create table if not exists public.game_sessions (
  id uuid primary key default gen_random_uuid(),
  party_id uuid not null references public.parties(id) on delete cascade,
  game_type text not null references public.games(id),
  status text not null default 'configuring' check (status in ('configuring', 'active', 'paused', 'finished')),
  config jsonb not null default '{}'::jsonb,
  current_round_number int not null default 0,
  created_at timestamptz not null default now(),
  ended_at timestamptz
);
create index if not exists idx_game_sessions_party on public.game_sessions(party_id);

create table if not exists public.game_rounds (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.game_sessions(id) on delete cascade,
  party_id uuid not null references public.parties(id) on delete cascade,
  round_number int not null,
  game_type text not null references public.games(id),
  status text not null default 'pending' check (status in ('pending', 'active', 'paused', 'locked', 'revealed')),
  public_payload jsonb not null default '{}'::jsonb,
  revealed_payload jsonb,
  duration_seconds int not null default 15,
  ends_at timestamptz,
  remaining_ms_on_pause int,
  created_at timestamptz not null default now(),
  unique (session_id, round_number)
);
create index if not exists idx_game_rounds_party on public.game_rounds(party_id, created_at desc);

create table if not exists public.round_secrets (
  round_id uuid primary key references public.game_rounds(id) on delete cascade,
  secret_payload jsonb not null
);

create table if not exists public.answers (
  id uuid primary key default gen_random_uuid(),
  party_id uuid not null references public.parties(id) on delete cascade,
  round_id uuid not null references public.game_rounds(id) on delete cascade,
  participant_id uuid not null references public.participants(id) on delete cascade,
  submitted_value text not null,
  is_correct boolean,
  points_awarded int not null default 0,
  submitted_at timestamptz not null default now(),
  unique (round_id, participant_id)
);
create index if not exists idx_answers_round on public.answers(round_id);

create table if not exists public.scores (
  id uuid primary key default gen_random_uuid(),
  party_id uuid not null references public.parties(id) on delete cascade,
  participant_id uuid not null references public.participants(id) on delete cascade,
  round_id uuid references public.game_rounds(id) on delete cascade,
  game_type text not null references public.games(id),
  points int not null default 0,
  created_at timestamptz not null default now(),
  unique (round_id, participant_id)
);
create index if not exists idx_scores_party on public.scores(party_id);

create table if not exists public.raffle_entries (
  id uuid primary key default gen_random_uuid(),
  party_id uuid not null references public.parties(id) on delete cascade,
  participant_id uuid references public.participants(id) on delete set null,
  display_name text not null,
  avatar_color text not null default '#FFE66D',
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists idx_raffle_entries_party on public.raffle_entries(party_id);

create table if not exists public.raffle_winners (
  id uuid primary key default gen_random_uuid(),
  party_id uuid not null references public.parties(id) on delete cascade,
  session_id uuid references public.game_sessions(id) on delete set null,
  entry_id uuid references public.raffle_entries(id) on delete set null,
  winner_name text not null,
  avatar_color text not null default '#FFE66D',
  race_data jsonb not null default '{}'::jsonb,
  drawn_at timestamptz not null default now()
);
create index if not exists idx_raffle_winners_party on public.raffle_winners(party_id, drawn_at desc);

create table if not exists public.songs (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  artist text not null,
  release_year int not null check (release_year between 1900 and 2100),
  genre text not null check (genre in ('Pop', 'OPM', 'Rock', 'Alternative', 'Hip-hop', 'R&B', 'Ballad', 'K-pop', 'Other')),
  language text not null check (language in ('Filipino', 'English', 'Korean', 'Japanese', 'Other')),
  difficulty text not null default 'medium' check (difficulty in ('easy', 'medium', 'hard')),
  audio_url text,
  clip_duration int not null default 15,
  lyrics_clue text,
  artist_hint text,
  extra_hint text,
  created_at timestamptz not null default now()
);
create index if not exists idx_songs_filters on public.songs(genre, language, difficulty, release_year);

create table if not exists public.party_events (
  id uuid primary key default gen_random_uuid(),
  party_id uuid not null references public.parties(id) on delete cascade,
  event_type text not null,
  message text not null,
  created_at timestamptz not null default now()
);
create index if not exists idx_party_events_party on public.party_events(party_id, created_at desc);

alter table public.games enable row level security;
alter table public.parties enable row level security;
alter table public.participants enable row level security;
alter table public.game_sessions enable row level security;
alter table public.game_rounds enable row level security;
alter table public.round_secrets enable row level security;
alter table public.answers enable row level security;
alter table public.scores enable row level security;
alter table public.raffle_entries enable row level security;
alter table public.raffle_winners enable row level security;
alter table public.songs enable row level security;
alter table public.party_events enable row level security;

drop policy if exists "Public read games" on public.games;
drop policy if exists "Public read parties" on public.parties;
drop policy if exists "Public read participants" on public.participants;
drop policy if exists "Public read game_sessions" on public.game_sessions;
drop policy if exists "Public read game_rounds" on public.game_rounds;
drop policy if exists "Public read scores" on public.scores;
drop policy if exists "Public read raffle_entries" on public.raffle_entries;
drop policy if exists "Public read raffle_winners" on public.raffle_winners;
drop policy if exists "Public read party_events" on public.party_events;

create policy "Public read games" on public.games for select using (true);
create policy "Public read parties" on public.parties for select using (true);
create policy "Public read participants" on public.participants for select using (true);
create policy "Public read game_sessions" on public.game_sessions for select using (true);
create policy "Public read game_rounds" on public.game_rounds for select using (true);
create policy "Public read scores" on public.scores for select using (true);
create policy "Public read raffle_entries" on public.raffle_entries for select using (true);
create policy "Public read raffle_winners" on public.raffle_winners for select using (true);
create policy "Public read party_events" on public.party_events for select using (true);

do $$ begin alter publication supabase_realtime add table public.parties; exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table public.participants; exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table public.game_sessions; exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table public.game_rounds; exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table public.scores; exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table public.raffle_entries; exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table public.raffle_winners; exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table public.party_events; exception when duplicate_object then null; end $$;

insert into storage.buckets (id, name, public)
values ('song-clips', 'song-clips', true)
on conflict (id) do nothing;

drop policy if exists "Public can play uploaded song clips" on storage.objects;
create policy "Public can play uploaded song clips"
on storage.objects for select
using (bucket_id = 'song-clips');
