// =====================================================================
// TRIOVERSE — AUTHENTICATION
// Public registration is disabled. Only the 3 seeded profiles can use
// the site. Real authorization is enforced by RLS — this file only
// handles the UI/session side.
// =====================================================================

const Auth = {
  _profile: null,
  _session: null,

  async getSession() {
    const { data } = await sb.auth.getSession();
    this._session = data.session;
    return this._session;
  },

  async currentProfile() {
    if (this._profile) return this._profile;
    const session = await this.getSession();
    if (!session) return null;
    const { data, error } = await sb
      .from("profiles")
      .select("*")
      .eq("id", session.user.id)
      .single();
    if (error) {
      console.error("[Auth] profile fetch failed", error);
      return null;
    }
    this._profile = data;
    return data;
  },

  async login(email, password) {
    const { data, error } = await sb.auth.signInWithPassword({ email, password });
    if (error) throw error;
    this._session = data.session;
    return data;
  },

  async logout() {
    await Presence.goOffline().catch(() => {});
    await sb.auth.signOut();
    this._session = null;
    this._profile = null;
    window.location.href = "login.html";
  },

  async requireAuth() {
    const session = await this.getSession();
    if (!session) {
      window.location.href = "login.html";
      return null;
    }
    const profile = await this.currentProfile();
    if (!profile) {
      // Authenticated with Supabase but not one of the 3 seeded profiles.
      Utils.toast("This account is not authorized for TRIOVERSE.", "error");
      await sb.auth.signOut();
      window.location.href = "login.html";
      return null;
    }
    return profile;
  },

  async requireAdmin() {
    const profile = await this.requireAuth();
    if (profile && !profile.is_admin) {
      window.location.href = "index.html";
      return null;
    }
    return profile;
  },

  onAuthChange(cb) {
    sb.auth.onAuthStateChange((_event, session) => {
      this._session = session;
      if (!session) this._profile = null;
      cb(session);
    });
  },
};

window.Auth = Auth;
