// =====================================================================
// TRIOVERSE — SUPABASE CLIENT
// Loaded after the supabase-js CDN script and config.js.
// =====================================================================

const { SUPABASE_URL, SUPABASE_ANON_KEY } = window.TRIOVERSE_CONFIG;

if (SUPABASE_URL.includes("YOUR-PROJECT-REF")) {
  console.warn(
    "[TRIOVERSE] Supabase is not configured yet. Edit js/config.js with your project URL and anon key."
  );
}

window.sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
  realtime: {
    params: { eventsPerSecond: 5 },
  },
});
