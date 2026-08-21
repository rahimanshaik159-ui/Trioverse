# TRIOVERSE

**Three Souls. One Brotherhood.**

A private digital universe for three friends — RAHIMAN, HARSHA, and NANDU — built as a real, working web application: real-time private chat, a memory archive, a Hall of Fame, shared future plans, time capsules, a private vault, and more. Not a mockup — every feature listed below is wired to a real PostgreSQL database via Supabase, protected by Row Level Security.

---

## 1. Overview

| | |
|---|---|
| Frontend | HTML5, CSS3, Vanilla JavaScript (no framework) |
| Backend | Supabase (PostgreSQL, Auth, Realtime, Storage) |
| Hosting | Any static host — GitHub Pages, Vercel, Netlify |
| Auth | Supabase Email/Password, 3 authorized accounts only, public sign-up disabled |
| Security | Row Level Security on every table + Storage bucket policy |

## 2. Features

- **Real-time chat** — TRIO BROTHERHOOD group chat + 3 private 1:1 chats, live messages, typing indicators, online/offline presence, read receipts, replies, emoji reactions, edit/delete own messages, image/video/file attachments, full-screen media viewer, search, infinite scroll.
- **Memories** — a searchable, filterable digital scrapbook with photo/video uploads, favorites, categories, and lazy-loaded pagination.
- **Hall of Fame** — dynamic awards system.
- **Places** — a map of everywhere the trio has been (free OpenStreetMap/Leaflet — no paid API).
- **Soundtrack** — the friendship's song list.
- **Brotherhood Wall** — permanent appreciation posts, separate from Chat.
- **Birthdays** — automatic countdown + tasteful birthday effects.
- **Future / Bucket List** — shared plans with status tracking.
- **Time Capsules** — locked messages that are cryptographically unreadable (via RLS, not CSS) until their unlock date.
- **Private Vault** — a shared, authenticated file vault for the three brothers only.
- **Admin Dashboard** — RAHIMAN-only content management, enforced at the database level.
- **PWA** — installable, with a service worker that caches only safe static UI assets (never private data).

Explicitly **not** implemented per the requirements file: Friendship Timeline, Inside Jokes, Games/Leaderboard, and various "optional advanced features" (AI Assistant, Friendship Galaxy, Stock Market, Random Bro Button, etc). These can be added later.

## 3. Folder Structure

```
TRIOVERSE/
├── index.html, login.html, trio.html, memories.html, chat.html,
│   hall-of-fame.html, places.html, soundtrack.html, wall.html,
│   birthdays.html, future.html, time-capsule.html, vault.html, settings.html
├── admin/
│   ├── index.html        ← full tabbed admin dashboard
│   └── memories.html, awards.html, places.html, settings.html   ← deep-link redirects into index.html
├── css/
│   ├── global.css        ← design system (glassmorphism, colors, layout, nav)
│   ├── components.css    ← chat UI, uploader, viewer, vault, capsules, admin tables
│   └── auth.css          ← login page
├── js/
│   ├── config.js          ← YOUR Supabase URL + anon key go here
│   ├── supabase.js        ← Supabase client bootstrap
│   ├── auth.js             ← login/logout/session/route guards
│   ├── data.js              ← all Supabase queries (one place per table)
│   ├── realtime.js          ← presence, typing indicators, chat subscriptions
│   ├── utils.js              ← formatting, toasts, modals, validation
│   ├── admin.js               ← admin dashboard logic
│   ├── components/navbar.js    ← shared nav + bottom nav + SW registration
│   └── pages/memories.js, chat.js
├── assets/img/            ← friend1.jpeg, friend2.jpeg, friend3.jpeg
├── assets/icons/favicon.svg
├── supabase/
│   ├── schema.sql   ← run 1st
│   ├── rls.sql      ← run 2nd
│   ├── storage.sql  ← run 3rd
│   └── seed.sql     ← run 4th (after creating the 3 auth users)
├── manifest.json
├── service-worker.js
└── README.md
```

## 4. Supabase Setup (step by step)

1. **Create a project** at [supabase.com](https://supabase.com) named `TRIOVERSE`.
2. **Auth settings** → Authentication → Providers → keep Email enabled. Authentication → Settings → turn **off** "Allow new users to sign up" (public registration is disabled per requirements).
3. **Create the 3 users** manually: Authentication → Users → "Add user" → enter each brother's email + a password. Do this for:
   - `srahiman268@gmail.com` (RAHIMAN — will be admin)
   - `gudlaharsha09@gmail.com` (HARSHA)
   - `nandudeeguntla@gmail.com` (NANDU)

   Copy each user's **UUID** shown in that screen — you'll need it in step 6.
4. **Run the schema** — SQL Editor → paste the contents of `supabase/schema.sql` → Run.
5. **Run RLS** — paste `supabase/rls.sql` → Run.
6. **Run seed data** — open `supabase/seed.sql`, replace `PASTE_RAHIMAN_UUID`, `PASTE_HARSHA_UUID`, `PASTE_NANDU_UUID` with the real UUIDs from step 3 (4 occurrences total — profiles + conversations block), then run it.
7. **Create Storage buckets & policies** — paste `supabase/storage.sql` → Run. This creates 5 **private** buckets: `trioverse-media`, `profile-images`, `private-vault`, `time-capsules`, `chat-attachments`.
8. **Enable Realtime** — Database → Replication → turn on replication for `messages`, `message_reactions`, and `user_presence` (Realtime is on by default for new projects, but confirm these tables are included).
9. **Get your API keys** — Project Settings → API → copy the **Project URL** and the **anon/public key**.
10. **Configure the frontend** — open `js/config.js` and paste your URL + anon key into `SUPABASE_URL` and `SUPABASE_ANON_KEY`. **Never** paste the `service_role` key anywhere in this project.

## 5. Local Development

No build step is required — it's plain HTML/CSS/JS.

```bash
cd TRIOVERSE
python3 -m http.server 8080
# or: npx serve
```

Visit `http://localhost:8080/login.html` and sign in with one of the 3 seeded accounts.

## 6. Deployment

### GitHub Pages
1. Push this folder to a GitHub repository.
2. Repo → Settings → Pages → Source: deploy from the `main` branch, root folder.
3. Your site will be live at `https://<username>.github.io/<repo>/`.
4. **Limitation**: GitHub Pages serves static files only — that's fine, since Supabase handles all backend logic. Just make sure `js/config.js` has your real project URL/anon key committed (this is safe — it's a public key protected by RLS) and that you never commit a `service_role` key.

### Vercel / Netlify
1. Import the repository (or drag-and-drop the folder for Netlify).
2. Framework preset: "Other" / static site. Build command: none. Output directory: `/`.
3. Deploy. Both platforms give you free HTTPS automatically.

In all cases: **do not** set the `service_role` key as a public environment variable exposed to the browser bundle — this project never needs it client-side.

## 7. Security Notes

- Every table has **Row Level Security enabled**; policies restrict reads/writes to the 3 seeded profiles (`is_trio_member()`), with additional ownership checks for edit/delete.
- Chat access is scoped by **conversation membership** (`is_conversation_member()`), not by trusting the frontend.
- **Time capsules** split metadata (`time_capsules`, always visible) from content (`time_capsule_content`), and the content table's SELECT policy requires `unlock_date <= current_date` (or `author_id = auth.uid()`) — so pre-unlock content genuinely cannot be queried, not just hidden by CSS/JS.
- All 5 Storage buckets are **private**; the frontend requests short-lived signed URLs (`Data.signedUrl`) rather than public URLs.
- The `anon` key is safe in frontend code specifically because of the RLS policies above — it grants no access on its own.
- The `service_role` key and database password are never referenced anywhere in this codebase.

## 8. Testing Checklist

**Auth** — valid login · invalid login · logout · session persists on refresh · a non-seeded Supabase user is rejected after login.

**Chat** — group chat send/receive live · 3 private chats work independently · typing indicator appears/disappears · presence dot updates · unread badge increments and clears on open · reply, react, edit, delete own message · image/video/file attachment upload + full-screen viewer · search filters the conversation list.

**Memories** — add with photos/videos · edit/delete (owner or admin only) · search + category/friend/year/favorite filters · pagination.

**Awards / Places / Soundtrack / Wall / Future Plans** — add/edit/delete, empty states, RLS ownership rules.

**Time Capsule** — create with a future unlock date · confirm content is inaccessible before that date (try querying `time_capsule_content` directly in SQL Editor as a non-author before unlock — it returns no rows) · confirm it opens after the date.

**Vault** — upload each allowed file type · size limit enforced (50MB) · delete own file · confirm a 4th, non-seeded account cannot read any vault row (RLS test).

**Responsive** — 375px (mobile), 768px (tablet), 1280px (desktop) — no horizontal scroll, bottom nav on mobile, top nav on desktop.

## 9. Troubleshooting

| Symptom | Likely Cause |
|---|---|
| "Supabase is not configured" toast | `js/config.js` still has placeholder URL/key |
| Login succeeds but redirects back to login | The Supabase auth user's UUID doesn't match a row in `profiles` — re-check `seed.sql` |
| Chat messages don't appear live | Realtime replication not enabled for `messages` table |
| Uploads fail with a permission error | Storage policies not run (`storage.sql`), or bucket name mismatch in `js/config.js` |
| Time capsule shows empty even after unlock date | Server/browser clock mismatch — RLS uses `current_date` on the database server |

## 10. License / Ownership

© 2026 TRIOVERSE — RAHIMAN. Private project, not for public distribution.
