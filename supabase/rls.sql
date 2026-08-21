-- =====================================================================
-- TRIOVERSE — ROW LEVEL SECURITY
-- Run AFTER schema.sql. This is what actually enforces "only the three
-- brothers can see/do this" — never trust frontend checks alone.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Helper functions (security definer so they can read profiles safely)
-- ---------------------------------------------------------------------
create or replace function is_trio_member() returns boolean as $$
  select exists (select 1 from profiles where id = auth.uid());
$$ language sql stable security definer;

create or replace function is_admin() returns boolean as $$
  select coalesce((select is_admin from profiles where id = auth.uid()), false);
$$ language sql stable security definer;

create or replace function is_conversation_member(conv_id uuid) returns boolean as $$
  select exists (
    select 1 from conversation_members
    where conversation_id = conv_id and profile_id = auth.uid()
  );
$$ language sql stable security definer;

-- ---------------------------------------------------------------------
-- Enable RLS everywhere
-- ---------------------------------------------------------------------
alter table profiles              enable row level security;
alter table memories              enable row level security;
alter table memory_participants   enable row level security;
alter table memory_media          enable row level security;
alter table awards                enable row level security;
alter table places                enable row level security;
alter table place_media           enable row level security;
alter table songs                 enable row level security;
alter table wall_messages         enable row level security;
alter table future_plans          enable row level security;
alter table time_capsules         enable row level security;
alter table time_capsule_content  enable row level security;
alter table vault_files           enable row level security;
alter table conversations         enable row level security;
alter table conversation_members  enable row level security;
alter table messages              enable row level security;
alter table message_reactions     enable row level security;
alter table message_attachments   enable row level security;
alter table message_reads         enable row level security;
alter table user_presence         enable row level security;
alter table website_settings      enable row level security;

-- ---------------------------------------------------------------------
-- PROFILES — the 3 brothers can read each other; only self/admin edits
-- ---------------------------------------------------------------------
create policy profiles_select on profiles for select
  using (is_trio_member());

create policy profiles_update_self on profiles for update
  using (id = auth.uid() or is_admin());

-- no public insert/delete — profiles are seeded manually (see seed.sql)

-- ---------------------------------------------------------------------
-- MEMORIES
-- ---------------------------------------------------------------------
create policy memories_select on memories for select using (is_trio_member());
create policy memories_insert on memories for insert with check (is_trio_member() and created_by = auth.uid());
create policy memories_update on memories for update using (is_trio_member() and (created_by = auth.uid() or is_admin()));
create policy memories_delete on memories for delete using (is_trio_member() and (created_by = auth.uid() or is_admin()));

create policy memory_participants_select on memory_participants for select using (is_trio_member());
create policy memory_participants_write on memory_participants for all
  using (is_trio_member()) with check (is_trio_member());

create policy memory_media_select on memory_media for select using (is_trio_member());
create policy memory_media_write on memory_media for all
  using (is_trio_member()) with check (is_trio_member());

-- ---------------------------------------------------------------------
-- AWARDS
-- ---------------------------------------------------------------------
create policy awards_select on awards for select using (is_trio_member());
create policy awards_insert on awards for insert with check (is_trio_member());
create policy awards_update on awards for update using (is_trio_member() and (created_by = auth.uid() or is_admin()));
create policy awards_delete on awards for delete using (is_trio_member() and (created_by = auth.uid() or is_admin()));

-- ---------------------------------------------------------------------
-- PLACES
-- ---------------------------------------------------------------------
create policy places_select on places for select using (is_trio_member());
create policy places_insert on places for insert with check (is_trio_member());
create policy places_update on places for update using (is_trio_member() and (added_by = auth.uid() or is_admin()));
create policy places_delete on places for delete using (is_trio_member() and (added_by = auth.uid() or is_admin()));

create policy place_media_select on place_media for select using (is_trio_member());
create policy place_media_write on place_media for all using (is_trio_member()) with check (is_trio_member());

-- ---------------------------------------------------------------------
-- SOUNDTRACK
-- ---------------------------------------------------------------------
create policy songs_select on songs for select using (is_trio_member());
create policy songs_insert on songs for insert with check (is_trio_member());
create policy songs_update on songs for update using (is_trio_member() and (added_by = auth.uid() or is_admin()));
create policy songs_delete on songs for delete using (is_trio_member() and (added_by = auth.uid() or is_admin()));

-- ---------------------------------------------------------------------
-- BROTHERHOOD WALL
-- ---------------------------------------------------------------------
create policy wall_select on wall_messages for select using (is_trio_member());
create policy wall_insert on wall_messages for insert with check (is_trio_member() and from_id = auth.uid());
create policy wall_delete on wall_messages for delete using (is_trio_member() and (from_id = auth.uid() or is_admin()));

-- ---------------------------------------------------------------------
-- FUTURE PLANS
-- ---------------------------------------------------------------------
create policy future_select on future_plans for select using (is_trio_member());
create policy future_insert on future_plans for insert with check (is_trio_member());
create policy future_update on future_plans for update using (is_trio_member());
create policy future_delete on future_plans for delete using (is_trio_member() and (added_by = auth.uid() or is_admin()));

-- ---------------------------------------------------------------------
-- TIME CAPSULES
-- Metadata always visible to the trio. CONTENT only selectable once
-- unlock_date has passed — enforced here, not in the UI.
-- ---------------------------------------------------------------------
create policy capsules_select on time_capsules for select using (is_trio_member());
create policy capsules_insert on time_capsules for insert with check (is_trio_member() and author_id = auth.uid());
create policy capsules_delete on time_capsules for delete using (is_trio_member() and (author_id = auth.uid() or is_admin()));

create policy capsule_content_select on time_capsule_content for select
  using (
    exists (
      select 1 from time_capsules tc
      where tc.id = capsule_id
        and is_trio_member()
        and (tc.unlock_date <= current_date or tc.author_id = auth.uid())
    )
  );
create policy capsule_content_insert on time_capsule_content for insert
  with check (
    exists (select 1 from time_capsules tc where tc.id = capsule_id and tc.author_id = auth.uid())
  );

-- ---------------------------------------------------------------------
-- PRIVATE VAULT — shared among the 3 authorized brothers only
-- ---------------------------------------------------------------------
create policy vault_select on vault_files for select using (is_trio_member());
create policy vault_insert on vault_files for insert with check (is_trio_member() and owner_id = auth.uid());
create policy vault_delete on vault_files for delete using (is_trio_member() and (owner_id = auth.uid() or is_admin()));

-- ---------------------------------------------------------------------
-- CHAT
-- ---------------------------------------------------------------------
create policy conversations_select on conversations for select
  using (is_conversation_member(id));

create policy conv_members_select on conversation_members for select
  using (is_trio_member() and is_conversation_member(conversation_id));

create policy messages_select on messages for select
  using (is_conversation_member(conversation_id));

create policy messages_insert on messages for insert
  with check (is_conversation_member(conversation_id) and sender_id = auth.uid());

create policy messages_update on messages for update
  using (sender_id = auth.uid() and is_conversation_member(conversation_id));

create policy messages_delete on messages for delete
  using (sender_id = auth.uid() and is_conversation_member(conversation_id));

create policy reactions_select on message_reactions for select
  using (exists (select 1 from messages m where m.id = message_id and is_conversation_member(m.conversation_id)));

create policy reactions_insert on message_reactions for insert
  with check (profile_id = auth.uid() and
    exists (select 1 from messages m where m.id = message_id and is_conversation_member(m.conversation_id)));

create policy reactions_delete on message_reactions for delete
  using (profile_id = auth.uid());

create policy attachments_select on message_attachments for select
  using (exists (select 1 from messages m where m.id = message_id and is_conversation_member(m.conversation_id)));

create policy attachments_insert on message_attachments for insert
  with check (exists (
    select 1 from messages m where m.id = message_id
      and m.sender_id = auth.uid() and is_conversation_member(m.conversation_id)
  ));

create policy reads_select on message_reads for select
  using (exists (select 1 from messages m where m.id = message_id and is_conversation_member(m.conversation_id)));

create policy reads_upsert on message_reads for insert
  with check (profile_id = auth.uid() and
    exists (select 1 from messages m where m.id = message_id and is_conversation_member(m.conversation_id)));

create policy reads_update on message_reads for update
  using (profile_id = auth.uid());

create policy presence_select on user_presence for select using (is_trio_member());
create policy presence_upsert on user_presence for insert with check (profile_id = auth.uid());
create policy presence_update on user_presence for update using (profile_id = auth.uid());

-- ---------------------------------------------------------------------
-- WEBSITE SETTINGS — trio can read, only admin can write
-- ---------------------------------------------------------------------
create policy settings_select on website_settings for select using (is_trio_member());
create policy settings_write on website_settings for all using (is_admin()) with check (is_admin());
