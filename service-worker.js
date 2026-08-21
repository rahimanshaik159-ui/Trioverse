// =====================================================================
// TRIOVERSE — SERVICE WORKER
// Caches ONLY safe, public, static UI assets (HTML shells, CSS, JS,
// fonts, the logo). It NEVER caches Supabase API/storage requests, so
// private chats, memories, and vault files are never written to the
// offline cache. If the network fails on an uncached request, we let
// the browser show its normal offline error rather than serving stale
// private data.
// =====================================================================

const CACHE_NAME = "trioverse-static-v1";
const STATIC_ASSETS = [
  "index.html", "login.html", "trio.html", "memories.html", "chat.html",
  "hall-of-fame.html", "places.html", "soundtrack.html", "wall.html",
  "birthdays.html", "future.html", "time-capsule.html", "vault.html", "settings.html",
  "css/global.css", "css/components.css", "css/auth.css",
  "js/config.js", "js/supabase.js", "js/auth.js", "js/utils.js", "js/realtime.js", "js/data.js",
  "js/components/navbar.js",
  "manifest.json", "assets/icons/favicon.svg",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(STATIC_ASSETS)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);

  // Never touch Supabase requests (auth, database, storage, realtime) —
  // those must always go live to respect RLS and stay fresh/private.
  if (url.hostname.endsWith(".supabase.co")) return;

  // Only handle same-origin GET requests for our known static assets.
  if (event.request.method !== "GET" || url.origin !== location.origin) return;

  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request).catch(() => cached);
    })
  );
});
