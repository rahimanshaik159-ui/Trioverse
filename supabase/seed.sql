-- =====================================================================
-- TRIOVERSE — SEED DATA
-- Run AFTER you have created the 3 auth users in
-- Supabase Dashboard → Authentication → Users (email/password, no public
-- sign-up). Replace the four 'PASTE_..._UUID' placeholders below with the
-- real auth.users.id values shown in that screen, then run this once.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1) PROFILES
-- ---------------------------------------------------------------------
insert into profiles (id, full_name, display_name, nickname, email, birthday, age_order, role_title, known_for, bio, photo_url, is_admin)
values
  ('d999cbef-0e1b-4481-ba98-e49e86c3a867', 'ABDUL RAHIMAN', 'RAHIMAN', 'RAHIMAN', 'srahiman268@gmail.com', '2007-09-05', 1,
   'The Eldest Brother 👑 — The Guide',
   'Random ideas, coding, and overthinking everything.',
   'A tech enthusiast and Diploma CSE student who loves coding, movies, technology, learning new things, and turning random ideas into projects. Often the tech brain of the trio.',
   'assets/img/friend1.jpeg', true),

  ('e4c50209-d3e0-450f-8cb6-4ccdfda2596b', 'HARSHAVARDHAN', 'HARSHA', 'HARSHA', 'gudlaharsha09@gmail.com', '2008-02-20', 2,
   'The Middle Brother ⚡ — The Balance',
   'Finding solutions when the other two are stuck.',
   'The problem solver of the trio who brings balance, support, and practical solutions whenever the other two need help.',
   'assets/img/friend2.jpeg', false),

  ('baf2ab1c-7838-42a7-93b6-093c3b978204', 'NANDU', 'NANDU', 'NANDU', 'nandudeeguntla@gmail.com', '2008-04-17', 3,
   'The Youngest Brother 🔥 — The Spark',
   'Movies, technology, and always learning something new.',
   'A movie and technology enthusiast who enjoys learning new things and bringing energy and fresh ideas to the trio.',
   'assets/img/friend3.jpeg', false)
on conflict (id) do update set
  full_name = excluded.full_name, display_name = excluded.display_name, nickname = excluded.nickname,
  email = excluded.email, birthday = excluded.birthday, age_order = excluded.age_order,
  role_title = excluded.role_title, known_for = excluded.known_for, bio = excluded.bio,
  photo_url = excluded.photo_url, is_admin = excluded.is_admin;

-- ---------------------------------------------------------------------
-- 2) DEFAULT CONVERSATIONS — 1 group + 3 direct chats
-- ---------------------------------------------------------------------
do $$
declare
  rahiman uuid := 'd999cbef-0e1b-4481-ba98-e49e86c3a867';
  harsha  uuid := 'e4c50209-d3e0-450f-8cb6-4ccdfda2596b';
  nandu   uuid := 'baf2ab1c-7838-42a7-93b6-093c3b978204';
  group_id uuid;
  dm1 uuid; dm2 uuid; dm3 uuid;
begin
  insert into conversations (type, name) values ('group', 'TRIO BROTHERHOOD') returning id into group_id;
  insert into conversation_members (conversation_id, profile_id) values
    (group_id, rahiman), (group_id, harsha), (group_id, nandu);

  insert into conversations (type, name) values ('direct', null) returning id into dm1;
  insert into conversation_members (conversation_id, profile_id) values (dm1, rahiman), (dm1, harsha);

  insert into conversations (type, name) values ('direct', null) returning id into dm2;
  insert into conversation_members (conversation_id, profile_id) values (dm2, rahiman), (dm2, nandu);

  insert into conversations (type, name) values ('direct', null) returning id into dm3;
  insert into conversation_members (conversation_id, profile_id) values (dm3, harsha), (dm3, nandu);
end $$;

-- ---------------------------------------------------------------------
-- 3) WEBSITE SETTINGS defaults
-- ---------------------------------------------------------------------
insert into website_settings (key, value) values
  ('friendship_start_date', '"2024-07-10"'),
  ('website_name', '"TRIOVERSE"'),
  ('tagline', '"Three Souls. One Brotherhood."')
on conflict (key) do nothing;

-- No fake memories, awards, places, songs, wall posts, or future plans are
-- seeded — per requirements these are added by the three brothers through
-- the website itself.
