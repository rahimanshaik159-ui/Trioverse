// =====================================================================
// TRIOVERSE — ADMIN DASHBOARD
// Frontend convenience only. Every action here is re-checked by RLS —
// a non-admin hitting these endpoints directly would still be rejected
// by the database.
// =====================================================================

(async () => {
  const me = await Auth.requireAdmin();
  if (!me) return;

  const content = document.getElementById("tabContent");
  const tabs = {
    memories: renderMemories, awards: renderAwards, places: renderPlaces, songs: renderSongs,
    wall: renderWall, future: renderFuture, capsules: renderCapsules, profiles: renderProfiles,
    chat: renderChatMod, settings: renderSettings
  };

  Utils.qsa("#adminTabs .chip").forEach(chip => chip.addEventListener("click", () => {
    Utils.qsa("#adminTabs .chip").forEach(c => c.classList.remove("active"));
    chip.classList.add("active");
    tabs[chip.dataset.tab]();
  }));

  async function renderMemories() {
    content.innerHTML = `<div class="page-loader"><span class="spinner"></span></div>`;
    const { rows } = await Data.listMemories({ pageSize: 100 });
    content.innerHTML = `<table class="admin-table"><thead><tr><th>Title</th><th>Date</th><th>Category</th><th>Favorite</th><th></th></tr></thead><tbody>
      ${rows.map(m => `<tr><td>${Utils.escapeHtml(m.title)}</td><td>${Utils.formatDate(m.memory_date)}</td><td>${m.category}</td><td>${m.is_favorite ? "⭐" : ""}</td>
        <td class="admin-actions"><button class="btn btn-danger btn-sm" data-del="${m.id}">Delete</button></td></tr>`).join("")}
      </tbody></table>`;
    Utils.qsa("[data-del]", content).forEach(b => b.addEventListener("click", async () => {
      if (!(await Utils.confirmDialog("Delete this memory permanently?"))) return;
      await Data.deleteMemory(b.dataset.del); renderMemories();
    }));
  }

  async function renderAwards() {
    content.innerHTML = `<div class="page-loader"><span class="spinner"></span></div>`;
    const awards = await Data.listAwards();
    content.innerHTML = `<table class="admin-table"><thead><tr><th>Award</th><th>Winner</th><th>Year</th><th></th></tr></thead><tbody>
      ${awards.map(a => `<tr><td>${Utils.escapeHtml(a.title)}</td><td>${a.profiles?.nickname || "—"}</td><td>${a.year}</td>
        <td class="admin-actions"><button class="btn btn-danger btn-sm" data-del="${a.id}">Delete</button></td></tr>`).join("")}
      </tbody></table>`;
    Utils.qsa("[data-del]", content).forEach(b => b.addEventListener("click", async () => {
      if (!(await Utils.confirmDialog("Delete this award?"))) return;
      await Data.deleteAward(b.dataset.del); renderAwards();
    }));
  }

  async function renderPlaces() {
    content.innerHTML = `<div class="page-loader"><span class="spinner"></span></div>`;
    const places = await Data.listPlaces();
    content.innerHTML = `<table class="admin-table"><thead><tr><th>Name</th><th>Date</th><th></th></tr></thead><tbody>
      ${places.map(p => `<tr><td>${Utils.escapeHtml(p.name)}</td><td>${p.place_date ? Utils.formatDate(p.place_date) : ""}</td>
        <td class="admin-actions"><button class="btn btn-danger btn-sm" data-del="${p.id}">Delete</button></td></tr>`).join("")}
      </tbody></table>`;
    Utils.qsa("[data-del]", content).forEach(b => b.addEventListener("click", async () => {
      if (!(await Utils.confirmDialog("Delete this place?"))) return;
      await Data.deletePlace(b.dataset.del); renderPlaces();
    }));
  }

  async function renderSongs() {
    content.innerHTML = `<div class="page-loader"><span class="spinner"></span></div>`;
    const songs = await Data.listSongs();
    content.innerHTML = `<table class="admin-table"><thead><tr><th>Song</th><th>Artist</th><th></th></tr></thead><tbody>
      ${songs.map(s => `<tr><td>${Utils.escapeHtml(s.song_name)}</td><td>${Utils.escapeHtml(s.artist || "")}</td>
        <td class="admin-actions"><button class="btn btn-danger btn-sm" data-del="${s.id}">Delete</button></td></tr>`).join("")}
      </tbody></table>`;
    Utils.qsa("[data-del]", content).forEach(b => b.addEventListener("click", async () => {
      if (!(await Utils.confirmDialog("Delete this song?"))) return;
      await Data.deleteSong(b.dataset.del); renderSongs();
    }));
  }

  async function renderWall() {
    content.innerHTML = `<div class="page-loader"><span class="spinner"></span></div>`;
    const posts = await Data.listWall();
    content.innerHTML = `<table class="admin-table"><thead><tr><th>From</th><th>Message</th><th></th></tr></thead><tbody>
      ${posts.map(p => `<tr><td>${p.from?.nickname || "?"}</td><td>${Utils.escapeHtml((p.message || "").slice(0, 60))}</td>
        <td class="admin-actions"><button class="btn btn-danger btn-sm" data-del="${p.id}">Delete</button></td></tr>`).join("")}
      </tbody></table>`;
    Utils.qsa("[data-del]", content).forEach(b => b.addEventListener("click", async () => {
      if (!(await Utils.confirmDialog("Delete this wall post?"))) return;
      await Data.deleteWall(b.dataset.del); renderWall();
    }));
  }

  async function renderFuture() {
    content.innerHTML = `<div class="page-loader"><span class="spinner"></span></div>`;
    const plans = await Data.listFuturePlans();
    content.innerHTML = `<table class="admin-table"><thead><tr><th>Title</th><th>Status</th><th></th></tr></thead><tbody>
      ${plans.map(p => `<tr><td>${Utils.escapeHtml(p.title)}</td><td>${p.status}</td>
        <td class="admin-actions"><button class="btn btn-danger btn-sm" data-del="${p.id}">Delete</button></td></tr>`).join("")}
      </tbody></table>`;
    Utils.qsa("[data-del]", content).forEach(b => b.addEventListener("click", async () => {
      if (!(await Utils.confirmDialog("Delete this plan?"))) return;
      await Data.deletePlan(b.dataset.del); renderFuture();
    }));
  }

  async function renderCapsules() {
    content.innerHTML = `<div class="page-loader"><span class="spinner"></span></div>`;
    const capsules = await Data.listCapsules();
    content.innerHTML = `<table class="admin-table"><thead><tr><th>Author</th><th>Unlock Date</th><th>Status</th><th></th></tr></thead><tbody>
      ${capsules.map(c => `<tr><td>${c.profiles?.nickname || "?"}</td><td>${Utils.formatDate(c.unlock_date)}</td><td>${c.status}</td>
        <td class="admin-actions"><button class="btn btn-danger btn-sm" data-del="${c.id}">Delete</button></td></tr>`).join("")}
      </tbody></table>`;
    Utils.qsa("[data-del]", content).forEach(b => b.addEventListener("click", async () => {
      if (!(await Utils.confirmDialog("Delete this time capsule?"))) return;
      await Data.deleteCapsule(b.dataset.del); renderCapsules();
    }));
  }

  async function renderProfiles() {
    content.innerHTML = `
    <div class="page-loader">
      <span class="spinner"></span>
    </div>
  `;

    const profiles = await Data.getProfiles();

    content.innerHTML = `
    <table class="admin-table">
      <thead>
        <tr>
          <th>Nickname</th>
          <th>Email</th>
          <th>Birthday</th>
          <th>Admin</th>
          <th>Actions</th>
        </tr>
      </thead>

      <tbody>
        ${profiles.map(p => `
          <tr>
            <td>${Utils.escapeHtml(p.nickname)}</td>
            <td>${Utils.escapeHtml(p.email)}</td>
            <td>${Utils.formatDate(p.birthday)}</td>
            <td>${p.is_admin ? "✅" : ""}</td>
            <td class="admin-actions">
              <button
                class="btn btn-primary btn-sm"
                data-change-password="${p.id}"
              >
                Change Password
              </button>
            </td>
          </tr>
        `).join("")}
      </tbody>
    </table>
  `;

    Utils.qsa("[data-change-password]", content).forEach(button => {
      button.addEventListener("click", async () => {
        const userId = button.dataset.changePassword;

        const newPassword = prompt(
          "Enter the new password (minimum 6 characters):"
        );

        if (!newPassword) return;

        if (newPassword.length < 6) {
          Utils.toast(
            "Password must contain at least 6 characters.",
            "error"
          );
          return;
        }

        try {
          button.disabled = true;
          button.textContent = "Changing...";

          const { data: sessionData } = await sb.auth.getSession();
          const accessToken = sessionData.session?.access_token;

          if (!accessToken) {
            throw new Error("You are not logged in.");
          }

          const { data, error } = await sb.functions.invoke(
            "admin-change-password",
            {
              body: {
                userId: userId,
                newPassword: newPassword
              },
              headers: {
                Authorization: `Bearer ${accessToken}`
              }
            }
          );

          if (error) throw error;

          if (!data?.success) {
            throw new Error(
              data?.error || "Password could not be changed."
            );
          }

          Utils.toast(
            "Password changed successfully.",
            "success"
          );

        } catch (error) {
          console.error("Password change error:", error);

          Utils.toast(
            error.message || "Failed to change password.",
            "error"
          );

        } finally {
          button.disabled = false;
          button.textContent = "Change Password";
        }
      });
    });
  }

  async function renderChatMod() {
    content.innerHTML = `<p>Chat moderation: as admin you can delete any message directly from the Chat page if it violates brotherhood norms — deletion there uses the same database rule that lets you moderate any conversation you're a member of. For messages in conversations you don't belong to, moderation must be performed via the Supabase dashboard SQL editor to preserve conversation-membership privacy.</p>`;
  }

  async function renderSettings() {
    content.innerHTML = `<div class="page-loader"><span class="spinner"></span></div>`;
    const { data } = await sb.from("website_settings").select("*");
    content.innerHTML = `
      <form id="settingsForm">
        ${(data || []).map(s => `
          <div class="form-group">
            <label>${s.key}</label>
            <input data-key="${s.key}" value='${JSON.stringify(s.value).replace(/'/g, "&#39;")}' />
          </div>`).join("")}
        <button type="submit" class="btn btn-primary">Save Settings</button>
      </form>`;
    document.getElementById("settingsForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      for (const input of Utils.qsa("[data-key]", content)) {
        let value;
        try { value = JSON.parse(input.value); } catch { value = input.value; }
        await sb.from("website_settings").upsert({ key: input.dataset.key, value });
      }
      Utils.toast("Settings saved.", "success");
    });
  }

  const deepLinkTab = sessionStorage.getItem("tv-admin-tab");
  if (deepLinkTab && tabs[deepLinkTab]) {
    sessionStorage.removeItem("tv-admin-tab");
    Utils.qsa("#adminTabs .chip").forEach(c => c.classList.toggle("active", c.dataset.tab === deepLinkTab));
    tabs[deepLinkTab]();
  } else {
    renderMemories();
  }
})();
