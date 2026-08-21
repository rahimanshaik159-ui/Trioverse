// =====================================================================
// TRIOVERSE — DATA ACCESS LAYER
// Thin wrappers around Supabase queries used across pages.
// =====================================================================

const Data = {
  // ---------------- PROFILES ----------------
  async getProfiles() {
    const { data, error } = await sb.from("profiles").select("*").order("age_order");
    if (error) throw error;
    return data;
  },

  // ---------------- MEMORIES ----------------
  async listMemories({ page = 0, pageSize = 12, category, friendId, year, favoriteOnly, search } = {}) {
    let q = sb.from("memories")
      .select("*, memory_media(*), memory_participants(profile_id)", { count: "exact" })
      .order("memory_date", { ascending: false })
      .range(page * pageSize, page * pageSize + pageSize - 1);
    if (category) q = q.eq("category", category);
    if (favoriteOnly) q = q.eq("is_favorite", true);
    if (year) q = q.gte("memory_date", `${year}-01-01`).lte("memory_date", `${year}-12-31`);
    if (search) q = q.or(`title.ilike.%${search}%,description.ilike.%${search}%,location.ilike.%${search}%`);
    const { data, error, count } = await q;
    if (error) throw error;
    let rows = data;
    if (friendId) rows = rows.filter((m) => m.memory_participants.some((p) => p.profile_id === friendId));
    return { rows, count };
  },

  async getMemory(id) {
    const { data, error } = await sb.from("memories")
      .select("*, memory_media(*), memory_participants(profile_id, profiles(*))")
      .eq("id", id).single();
    if (error) throw error;
    return data;
  },

  async createMemory(memory, participantIds = []) {
    const { data, error } = await sb.from("memories").insert(memory).select().single();
    if (error) throw error;
    if (participantIds.length) {
      await sb.from("memory_participants").insert(
        participantIds.map((profile_id) => ({ memory_id: data.id, profile_id }))
      );
    }
    return data;
  },

  async updateMemory(id, patch) {
    const { data, error } = await sb.from("memories").update(patch).eq("id", id).select().single();
    if (error) throw error;
    return data;
  },

  async deleteMemory(id) {
    const { error } = await sb.from("memories").delete().eq("id", id);
    if (error) throw error;
  },

  async addMemoryMedia(memoryId, mediaType, storagePath) {
    const { error } = await sb.from("memory_media").insert({ memory_id: memoryId, media_type: mediaType, storage_path: storagePath });
    if (error) throw error;
  },

  // ---------------- AWARDS ----------------
  async listAwards() {
    const { data, error } = await sb.from("awards").select("*, profiles:winner_id(*)").order("year", { ascending: false });
    if (error) throw error;
    return data;
  },
  async createAward(award) {
    const { data, error } = await sb.from("awards").insert(award).select().single();
    if (error) throw error;
    return data;
  },
  async deleteAward(id) {
    const { error } = await sb.from("awards").delete().eq("id", id);
    if (error) throw error;
  },

  // ---------------- PLACES ----------------
  async listPlaces(search) {
    let q = sb.from("places").select("*, place_media(*)").order("place_date", { ascending: false });
    if (search) q = q.or(`name.ilike.%${search}%,description.ilike.%${search}%`);
    const { data, error } = await q;
    if (error) throw error;
    return data;
  },
  async createPlace(place) {
    const { data, error } = await sb.from("places").insert(place).select().single();
    if (error) throw error;
    return data;
  },
  async deletePlace(id) {
    const { error } = await sb.from("places").delete().eq("id", id);
    if (error) throw error;
  },

  // ---------------- SONGS ----------------
  async listSongs() {
    const { data, error } = await sb.from("songs").select("*").order("created_at", { ascending: false });
    if (error) throw error;
    return data;
  },
  async createSong(song) {
    const { data, error } = await sb.from("songs").insert(song).select().single();
    if (error) throw error;
    return data;
  },
  async deleteSong(id) {
    const { error } = await sb.from("songs").delete().eq("id", id);
    if (error) throw error;
  },

  // ---------------- WALL ----------------
  async listWall() {
    const { data, error } = await sb.from("wall_messages")
      .select("*, from:from_id(*), to:to_id(*)").order("created_at", { ascending: false });
    if (error) throw error;
    return data;
  },
  async postWall(msg) {
    const { data, error } = await sb.from("wall_messages").insert(msg).select().single();
    if (error) throw error;
    return data;
  },
  async deleteWall(id) {
    const { error } = await sb.from("wall_messages").delete().eq("id", id);
    if (error) throw error;
  },

  // ---------------- FUTURE PLANS ----------------
  async listFuturePlans() {
    const { data, error } = await sb.from("future_plans").select("*, profiles:added_by(*)").order("created_at", { ascending: false });
    if (error) throw error;
    return data;
  },
  async createPlan(plan) {
    const { data, error } = await sb.from("future_plans").insert(plan).select().single();
    if (error) throw error;
    return data;
  },
  async updatePlanStatus(id, status) {
    const { error } = await sb.from("future_plans").update({ status }).eq("id", id);
    if (error) throw error;
  },
  async deletePlan(id) {
    const { error } = await sb.from("future_plans").delete().eq("id", id);
    if (error) throw error;
  },

  // ---------------- TIME CAPSULES ----------------
  async listCapsules() {
    const { data, error } = await sb.from("time_capsules").select("*, profiles:author_id(*)").order("unlock_date");
    if (error) throw error;
    return data;
  },
  async getCapsuleContent(capsuleId) {
    // Will simply return zero rows if RLS blocks it (still locked) —
    // that's the database enforcing the unlock date, not the UI.
    const { data, error } = await sb.from("time_capsule_content").select("*").eq("capsule_id", capsuleId).maybeSingle();
    if (error) throw error;
    return data;
  },
  async createCapsule(authorId, unlockDate, message, mediaPath) {
    const { data, error } = await sb.from("time_capsules").insert({ author_id: authorId, unlock_date: unlockDate }).select().single();
    if (error) throw error;
    await sb.from("time_capsule_content").insert({ capsule_id: data.id, message, media_path: mediaPath });
    return data;
  },
  async deleteCapsule(id) {
    const { error } = await sb.from("time_capsules").delete().eq("id", id);
    if (error) throw error;
  },

  // ---------------- VAULT ----------------
  async listVault(folder) {
    let q = sb.from("vault_files").select("*, profiles:owner_id(*)").order("created_at", { ascending: false });
    if (folder) q = q.eq("folder", folder);
    const { data, error } = await q;
    if (error) throw error;
    return data;
  },
  async addVaultFile(file) {
    const { data, error } = await sb.from("vault_files").insert(file).select().single();
    if (error) throw error;
    return data;
  },
  async deleteVaultFile(id) {
    const { error } = await sb.from("vault_files").delete().eq("id", id);
    if (error) throw error;
  },

  // ---------------- STATISTICS ----------------
  async getStats() {
    const counts = async (table, filter) => {
      let q = sb.from(table).select("*", { count: "exact", head: true });
      if (filter) q = filter(q);
      const { count } = await q;
      return count || 0;
    };
    const [memories, photos, videos, awards, places, songs, plans, plansDone, messages, capsules] = await Promise.all([
      counts("memories"),
      counts("memory_media", (q) => q.eq("media_type", "photo")),
      counts("memory_media", (q) => q.eq("media_type", "video")),
      counts("awards"),
      counts("places"),
      counts("songs"),
      counts("future_plans"),
      counts("future_plans", (q) => q.eq("status", "Completed")),
      counts("messages"),
      counts("time_capsules"),
    ]);
    const trips = await counts("memories", (q) => q.eq("category", "Trip"));
    const movies = await counts("memories", (q) => q.eq("category", "Movie"));
    return { memories, photos, videos, awards, places, songs, plans, plansDone, messages, capsules, trips, movies };
  },

  // ---------------- STORAGE HELPERS ----------------
  async uploadFile(bucket, path, file) {
    const { error } = await sb.storage.from(bucket).upload(path, file, { upsert: false });
    if (error) throw error;
    return path;
  },

  async signedUrl(bucket, path, expiresIn = 3600) {
    const { data, error } = await sb.storage.from(bucket).createSignedUrl(path, expiresIn);
    if (error) throw error;
    return data.signedUrl;
  },
};

window.Data = Data;
