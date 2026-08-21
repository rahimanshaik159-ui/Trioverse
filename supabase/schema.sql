-- =====================================================================
-- TRIOVERSE — DATABASE SCHEMA
-- Run this FIRST in the Supabase SQL Editor, then rls.sql, then storage.sql
-- =====================================================================

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------
-- PROFILES  (one row per authorized brother, id = auth.users.id)
-- ---------------------------------------------------------------------
create table if not exists profiles (
  id              uuid primary key references auth.users(id) on delete cascade,
  full_name       text not null,
  display_name    text not null,
  nickname        text not null,
  email           text not null unique,
  birthday        date not null,
  age_order       int not null unique,          -- 1 eldest, 2 middle, 3 youngest
  role_title      text,                          -- "The Eldest Brother"
  known_for       text,
  bio             text,
  hobbies         text,
  interests       text,
  favorite_movie  text,
  favorite_song   text,
  favorite_food   text,
  favorite_color  text,
  favorite_quote  text,
  funny_fact      text,
  photo_url       text,
  is_admin        boolean not null default false,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- MEMORIES
-- ---------------------------------------------------------------------
create table if not exists memories (
  id            uuid primary key default gen_random_uuid(),
  title         text not null,
  description   text,
  memory_date   date not null,
  location      text,
  category      text not null check (category in
                  ('College','Trip','Birthday','Movie','Celebration','Food','Project','Random','Other')),
  is_favorite   boolean not null default false,
  created_by    uuid not null references profiles(id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index if not exists idx_memories_date on memories(memory_date desc);
create index if not exists idx_memories_category on memories(category);
create index if not exists idx_memories_favorite on memories(is_favorite);

create table if not exists memory_participants (
  memory_id  uuid not null references memories(id) on delete cascade,
  profile_id uuid not null references profiles(id) on delete cascade,
  primary key (memory_id, profile_id)
);

create table if not exists memory_media (
  id            uuid primary key default gen_random_uuid(),
  memory_id     uuid not null references memories(id) on delete cascade,
  media_type    text not null check (media_type in ('photo','video')),
  storage_path  text not null,        -- path inside trioverse-media bucket
  created_at    timestamptz not null default now()
);
create index if not exists idx_memory_media_memory on memory_media(memory_id);

-- ---------------------------------------------------------------------
-- HALL OF FAME AWARDS
-- ---------------------------------------------------------------------
create table if not exists awards (
  id          uuid primary key default gen_random_uuid(),
  title       text not null,
  winner_id   uuid references profiles(id) on delete set null,
  year        int not null,
  reason      text,
  photo_url   text,
  created_by  uuid references profiles(id) on delete set null,
  created_at  timestamptz not null default now()
);
create index if not exists idx_awards_year on awards(year desc);

-- ---------------------------------------------------------------------
-- PLACES
-- ---------------------------------------------------------------------
create table if not exists places (
  id           uuid primary key default gen_random_uuid(),
  name         text not null,
  place_date   date,
  latitude     numeric(9,6),
  longitude    numeric(9,6),
  description  text,
  added_by     uuid references profiles(id) on delete set null,
  created_at   timestamptz not null default now()
);

create table if not exists place_media (
  id            uuid primary key default gen_random_uuid(),
  place_id      uuid not null references places(id) on delete cascade,
  storage_path  text not null,
  created_at    timestamptz not null default now()
);
create index if not exists idx_place_media_place on place_media(place_id);

-- ---------------------------------------------------------------------
-- SOUNDTRACK
-- ---------------------------------------------------------------------
create table if not exists songs (
  id          uuid primary key default gen_random_uuid(),
  song_name   text not null,
  artist      text,
  year        int,
  added_by    uuid references profiles(id) on delete set null,
  reason      text,
  link        text,
  created_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- BROTHERHOOD WALL  (permanent posts — separate from chat)
-- ---------------------------------------------------------------------
create table if not exists wall_messages (
  id          uuid primary key default gen_random_uuid(),
  from_id     uuid not null references profiles(id) on delete cascade,
  to_id       uuid references profiles(id) on delete cascade, -- null = to everyone
  message     text not null,
  photo_url   text,
  created_at  timestamptz not null default now()
);
create index if not exists idx_wall_created on wall_messages(created_at desc);

-- ---------------------------------------------------------------------
-- FUTURE / BUCKET LIST
-- ---------------------------------------------------------------------
create table if not exists future_plans (
  id            uuid primary key default gen_random_uuid(),
  title         text not null,
  description   text,
  target_date   date,
  status        text not null default 'Pending' check (status in ('Pending','In Progress','Completed')),
  category      text check (category in
                  ('Places to visit','Things to do','Movies to watch','Projects to build','Challenges','Life goals','Reunion plans')),
  added_by      uuid references profiles(id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index if not exists idx_future_status on future_plans(status);

-- ---------------------------------------------------------------------
-- TIME CAPSULES
-- Split metadata (always visible) from content (RLS-gated by unlock_date)
-- so pre-unlock content is genuinely unreadable at the database level.
-- ---------------------------------------------------------------------
create table if not exists time_capsules (
  id           uuid primary key default gen_random_uuid(),
  author_id    uuid not null references profiles(id) on delete cascade,
  unlock_date  date not null,
  status       text not null default 'Locked' check (status in ('Locked','Unlocked')),
  created_at   timestamptz not null default now()
);

create table if not exists time_capsule_content (
  capsule_id   uuid primary key references time_capsules(id) on delete cascade,
  message      text,
  media_path   text
);

-- Keep status in sync (informational only — real enforcement is RLS on content table)
create or replace function trg_update_capsule_status() returns trigger as $$
begin
  update time_capsules
    set status = case when unlock_date <= current_date then 'Unlocked' else 'Locked' end
    where id = new.id or id = old.id;
  return null;
end;
$$ language plpgsql security definer;

-- ---------------------------------------------------------------------
-- PRIVATE VAULT
-- ---------------------------------------------------------------------
create table if not exists vault_files (
  id            uuid primary key default gen_random_uuid(),
  owner_id      uuid not null references profiles(id) on delete cascade,
  folder        text not null check (folder in
                  ('Private Photos','Private Videos','Screenshots','Documents','Personal Notes')),
  file_name     text not null,
  storage_path  text not null,
  file_type     text,
  file_size     bigint,
  note          text,          -- for "Personal Notes" text entries
  created_at    timestamptz not null default now()
);
create index if not exists idx_vault_folder on vault_files(folder);

-- ---------------------------------------------------------------------
-- CHAT: conversations, members, messages, reactions, attachments, reads
-- ---------------------------------------------------------------------
create table if not exists conversations (
  id          uuid primary key default gen_random_uuid(),
  type        text not null check (type in ('group','direct')),
  name        text,             -- e.g. "TRIO BROTHERHOOD" for the group chat
  created_at  timestamptz not null default now()
);

create table if not exists conversation_members (
  conversation_id  uuid not null references conversations(id) on delete cascade,
  profile_id       uuid not null references profiles(id) on delete cascade,
  joined_at        timestamptz not null default now(),
  primary key (conversation_id, profile_id)
);
create index if not exists idx_conv_members_profile on conversation_members(profile_id);

create table if not exists messages (
  id               uuid primary key default gen_random_uuid(),
  conversation_id  uuid not null references conversations(id) on delete cascade,
  sender_id        uuid not null references profiles(id) on delete cascade,
  content          text,
  reply_to_id      uuid references messages(id) on delete set null,
  edited_at        timestamptz,
  deleted_at       timestamptz,
  created_at       timestamptz not null default now()
);
create index if not exists idx_messages_conv_created on messages(conversation_id, created_at desc);

create table if not exists message_reactions (
  id          uuid primary key default gen_random_uuid(),
  message_id  uuid not null references messages(id) on delete cascade,
  profile_id  uuid not null references profiles(id) on delete cascade,
  emoji       text not null,
  created_at  timestamptz not null default now(),
  unique (message_id, profile_id, emoji)
);

create table if not exists message_attachments (
  id            uuid primary key default gen_random_uuid(),
  message_id    uuid not null references messages(id) on delete cascade,
  storage_path  text not null,
  file_type     text,      -- image | video | file
  file_name     text,
  file_size     bigint,
  created_at    timestamptz not null default now()
);

create table if not exists message_reads (
  message_id  uuid not null references messages(id) on delete cascade,
  profile_id  uuid not null references profiles(id) on delete cascade,
  read_at     timestamptz not null default now(),
  primary key (message_id, profile_id)
);

create table if not exists user_presence (
  profile_id  uuid primary key references profiles(id) on delete cascade,
  is_online   boolean not null default false,
  last_seen   timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- WEBSITE SETTINGS (admin-editable key/value store)
-- ---------------------------------------------------------------------
create table if not exists website_settings (
  key         text primary key,
  value       jsonb not null,
  updated_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- updated_at maintenance trigger
-- ---------------------------------------------------------------------
create or replace function trg_set_updated_at() returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists set_updated_at_profiles on profiles;
create trigger set_updated_at_profiles before update on profiles
  for each row execute function trg_set_updated_at();

drop trigger if exists set_updated_at_memories on memories;
create trigger set_updated_at_memories before update on memories
  for each row execute function trg_set_updated_at();

drop trigger if exists set_updated_at_future on future_plans;
create trigger set_updated_at_future before update on future_plans
  for each row execute function trg_set_updated_at();
