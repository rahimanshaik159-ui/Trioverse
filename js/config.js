// =====================================================================
// TRIOVERSE — CONFIGURATION
// Fill these in AFTER you create your Supabase project.
// The anon/public key is safe to use in frontend code ONLY because
// every table is protected by Row Level Security (see supabase/rls.sql).
// NEVER put the service_role key or DB password here or anywhere in
// the frontend / GitHub repo.
// =====================================================================

window.TRIOVERSE_CONFIG = {
  SUPABASE_URL: "https://ahahgtytwllmlzunlezq.supabase.co", // TODO: replace
  SUPABASE_ANON_KEY: "sb_publishable_CsxLRcuslaICP0nYVOFHDA_CY0LF15j",             // TODO: replace

  BUCKETS: {
    media: "trioverse-media",
    profile: "profile-images",
    vault: "private-vault",
    capsules: "time-capsules",
    chat: "chat-attachments",
  },

  FRIENDSHIP_START_DATE: "2024-07-10",
  MAX_UPLOAD_MB: 50,
};
