// =====================================================================
// TRIOVERSE — MEMORIES PAGE
// =====================================================================

(async () => {
  const profile = await Auth.requireAuth();
  if (!profile) return;
  Presence.goOnline(profile.id);

  const PAGE_SIZE = 12;
  let page = 0;
  let totalCount = 0;
  let allProfiles = [];
  let filters = { category: "", friendId: "", year: "", favoriteOnly: false, search: "" };

  allProfiles = await Data.getProfiles();
  const friendSelect = document.getElementById("friendFilter");
  friendSelect.innerHTML += allProfiles.map(p => `<option value="${p.id}">${p.nickname}</option>`).join("");

  const yearSelect = document.getElementById("yearFilter");
  const thisYear = new Date().getFullYear();
  for (let y = thisYear; y >= 2020; y--) yearSelect.innerHTML += `<option value="${y}">${y}</option>`;

  const grid = document.getElementById("memoriesGrid");
  const pageInfo = document.getElementById("pageInfo");

  async function load() {
    grid.innerHTML = Array(6).fill('<div class="glass-card skeleton skeleton-card"></div>').join("");
    try {
      const { rows, count } = await Data.listMemories({ page, pageSize: PAGE_SIZE, ...filters });
      totalCount = count;
      if (!rows.length) {
        grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1;"><div class="icon">📸</div>No memories yet. Your first memory is waiting to be added.</div>`;
      } else {
        grid.innerHTML = "";
        for (const m of rows) grid.appendChild(await renderCard(m));
      }
      const maxPage = Math.max(0, Math.ceil(totalCount / PAGE_SIZE) - 1);
      pageInfo.textContent = `Page ${page + 1} of ${maxPage + 1}`;
      document.getElementById("prevPage").disabled = page === 0;
      document.getElementById("nextPage").disabled = page >= maxPage;
    } catch (e) {
      console.error(e);
      grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1;">Something went wrong loading memories. Please try again.</div>`;
    }
  }

  async function renderCard(m) {
    const el = document.createElement("div");
    el.className = "glass-card memory-card";
    const photo = m.memory_media?.find(x => x.media_type === "photo");
    let imgUrl = null;
    if (photo) imgUrl = await Data.signedUrl(window.TRIOVERSE_CONFIG.BUCKETS.media, photo.storage_path).catch(() => null);
    el.innerHTML = `
      <button class="fav-btn" data-id="${m.id}" data-fav="${m.is_favorite}">${m.is_favorite ? "⭐" : "☆"}</button>
      ${imgUrl ? `<img loading="lazy" src="${imgUrl}" alt="${Utils.escapeHtml(m.title)}" />` : `<div class="memory-thumb"></div>`}
      <div class="memory-card-body">
        <span class="memory-badge">${m.category}</span>
        <h3>${Utils.escapeHtml(m.title)}</h3>
        <p class="meta mb-0">${Utils.formatDate(m.memory_date)} ${m.location ? "• " + Utils.escapeHtml(m.location) : ""}</p>
      </div>`;
    el.querySelector(".fav-btn").addEventListener("click", async (e) => {
      e.stopPropagation();
      const btn = e.currentTarget;
      const newFav = btn.dataset.fav !== "true";
      await Data.updateMemory(m.id, { is_favorite: newFav });
      btn.dataset.fav = String(newFav);
      btn.textContent = newFav ? "⭐" : "☆";
    });
    el.addEventListener("click", () => openDetails(m.id));
    return el;
  }

  document.getElementById("searchInput").addEventListener("input", Utils.debounce((e) => {
    filters.search = e.target.value.trim(); page = 0; load();
  }, 350));
  document.getElementById("categoryFilter").addEventListener("change", (e) => { filters.category = e.target.value; page = 0; load(); });
  document.getElementById("friendFilter").addEventListener("change", (e) => { filters.friendId = e.target.value; page = 0; load(); });
  document.getElementById("yearFilter").addEventListener("change", (e) => { filters.year = e.target.value; page = 0; load(); });
  document.getElementById("favToggle").addEventListener("click", (e) => {
    filters.favoriteOnly = !filters.favoriteOnly;
    e.currentTarget.classList.toggle("active", filters.favoriteOnly);
    page = 0; load();
  });
  document.getElementById("prevPage").addEventListener("click", () => { if (page > 0) { page--; load(); } });
  document.getElementById("nextPage").addEventListener("click", () => { page++; load(); });

  // ---------------- Details modal + full-screen viewer ----------------
  async function openDetails(id) {
    const m = await Data.getMemory(id);
    const mediaUrls = await Promise.all((m.memory_media || []).map(async (mm) => ({
      ...mm, url: await Data.signedUrl(window.TRIOVERSE_CONFIG.BUCKETS.media, mm.storage_path).catch(() => null),
    })));
    const root = document.getElementById("memoryModalRoot");
    const isOwner = m.created_by === profile.id;
    root.innerHTML = `
      <div class="modal-overlay" id="memOverlay">
        <div class="modal glass-card" style="max-width:640px;text-align:left;max-height:88vh;overflow-y:auto;">
          <span class="memory-badge">${m.category}</span>
          <h3>${Utils.escapeHtml(m.title)}</h3>
          <p class="meta">${Utils.formatDate(m.memory_date)} ${m.location ? "• " + Utils.escapeHtml(m.location) : ""}</p>
          <p>${Utils.escapeHtml(m.description || "")}</p>
          ${m.memory_participants?.length ? `<p class="meta">With: ${m.memory_participants.map(p => p.profiles?.nickname).join(", ")}</p>` : ""}
          <div class="grid grid-3" style="gap:8px;">
            ${mediaUrls.map((mm, i) => mm.url ? `
              <div class="memory-thumb" style="cursor:pointer;border-radius:10px;overflow:hidden;" data-idx="${i}">
                ${mm.media_type === "video"
                  ? `<video src="${mm.url}" style="width:100%;aspect-ratio:4/3;object-fit:cover;"></video>`
                  : `<img src="${mm.url}" style="width:100%;aspect-ratio:4/3;object-fit:cover;" loading="lazy" />`}
              </div>` : "").join("")}
          </div>
          <div class="modal-actions">
            ${(isOwner || profile.is_admin) ? `<button class="btn btn-danger btn-sm" id="deleteMemBtn">Delete</button>` : ""}
            <button class="btn btn-ghost" id="closeMem">Close</button>
          </div>
        </div>
      </div>`;
    Utils.qsa("[data-idx]", root).forEach(el => el.addEventListener("click", () => openViewer(mediaUrls, +el.dataset.idx)));
    const overlay = document.getElementById("memOverlay");
    overlay.addEventListener("click", (e) => { if (e.target === overlay || e.target.id === "closeMem") root.innerHTML = ""; });
    document.getElementById("deleteMemBtn")?.addEventListener("click", async () => {
      const ok = await Utils.confirmDialog("This memory will be permanently deleted.", { title: "Delete memory?" });
      if (!ok) return;
      await Data.deleteMemory(m.id);
      root.innerHTML = "";
      Utils.toast("Memory deleted.", "success");
      load();
    });
  }

  function openViewer(mediaList, startIdx) {
    let idx = startIdx;
    const root = document.getElementById("viewerRoot");
    function render() {
      const item = mediaList[idx];
      root.innerHTML = `
        <div class="viewer-overlay" id="viewerOverlay">
          <button class="icon-btn viewer-close" id="viewerClose">✕</button>
          ${mediaList.length > 1 ? `<button class="viewer-nav viewer-prev" id="viewerPrev">‹</button>` : ""}
          ${item.media_type === "video"
            ? `<video src="${item.url}" controls autoplay></video>`
            : `<img src="${item.url}" alt="" />`}
          ${mediaList.length > 1 ? `<button class="viewer-nav viewer-next" id="viewerNext">›</button>` : ""}
        </div>`;
      document.getElementById("viewerClose").addEventListener("click", () => root.innerHTML = "");
      document.getElementById("viewerOverlay").addEventListener("click", (e) => { if (e.target.id === "viewerOverlay") root.innerHTML = ""; });
      document.getElementById("viewerPrev")?.addEventListener("click", () => { idx = (idx - 1 + mediaList.length) % mediaList.length; render(); });
      document.getElementById("viewerNext")?.addEventListener("click", () => { idx = (idx + 1) % mediaList.length; render(); });
    }
    render();
  }

  // ---------------- Add memory ----------------
  document.getElementById("addMemoryBtn").addEventListener("click", () => {
    const root = document.getElementById("memoryModalRoot");
    root.innerHTML = `
      <div class="modal-overlay" id="addOverlay">
        <div class="modal glass-card" style="max-width:560px;text-align:left;max-height:88vh;overflow-y:auto;">
          <h3>Add Memory</h3>
          <form id="addMemForm">
            <div class="form-group"><label>Title</label><input required id="mTitle" /></div>
            <div class="form-row">
              <div class="form-group"><label>Date</label><input required type="date" id="mDate" /></div>
              <div class="form-group"><label>Category</label>
                <select id="mCategory">
                  <option>College</option><option>Trip</option><option>Birthday</option><option>Movie</option>
                  <option>Celebration</option><option>Food</option><option>Project</option><option>Random</option><option>Other</option>
                </select>
              </div>
            </div>
            <div class="form-group"><label>Location</label><input id="mLocation" /></div>
            <div class="form-group"><label>Description</label><textarea id="mDescription"></textarea></div>
            <div class="form-group">
              <label>Friends Involved</label>
              <div class="chip-row" id="mFriends">
                ${allProfiles.map(p => `<button type="button" class="chip" data-id="${p.id}">${p.nickname}</button>`).join("")}
              </div>
            </div>
            <div class="form-group">
              <label>Photos / Videos</label>
              <div class="uploader" id="mUploader">
                <input type="file" id="mFiles" multiple accept="image/*,video/*" />
                <p class="mb-0">Tap to choose photos or videos (max 50MB each)</p>
              </div>
              <div class="upload-preview" id="mPreview"></div>
            </div>
            <div class="modal-actions">
              <button type="button" class="btn btn-ghost" id="cancelAdd">Cancel</button>
              <button type="submit" class="btn btn-primary" id="submitAdd">Save Memory</button>
            </div>
          </form>
        </div>
      </div>`;
    const selectedFriends = new Set();
    Utils.qsa("#mFriends .chip").forEach(chip => chip.addEventListener("click", () => {
      chip.classList.toggle("active");
      selectedFriends.has(chip.dataset.id) ? selectedFriends.delete(chip.dataset.id) : selectedFriends.add(chip.dataset.id);
    }));

    let selectedFiles = [];
    const uploader = document.getElementById("mUploader");
    const fileInput = document.getElementById("mFiles");
    uploader.addEventListener("click", () => fileInput.click());
    fileInput.addEventListener("change", () => {
      selectedFiles = [...fileInput.files];
      renderPreview();
    });
    function renderPreview() {
      const preview = document.getElementById("mPreview");
      preview.innerHTML = selectedFiles.map((f, i) => `
        <div class="upload-preview-item">
          ${f.type.startsWith("video") ? `<video src="${URL.createObjectURL(f)}"></video>` : `<img src="${URL.createObjectURL(f)}" />`}
          <button type="button" class="remove" data-i="${i}">✕</button>
        </div>`).join("");
      Utils.qsa(".remove", preview).forEach(btn => btn.addEventListener("click", () => {
        selectedFiles.splice(+btn.dataset.i, 1); renderPreview();
      }));
    }

    document.getElementById("cancelAdd").addEventListener("click", () => root.innerHTML = "");
    document.getElementById("addOverlay").addEventListener("click", (e) => { if (e.target.id === "addOverlay") root.innerHTML = ""; });

    document.getElementById("addMemForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const submitBtn = document.getElementById("submitAdd");
      submitBtn.disabled = true;
      submitBtn.textContent = "Saving...";
      try {
        for (const f of selectedFiles) {
          const check = Utils.validateFile(f, { maxMB: window.TRIOVERSE_CONFIG.MAX_UPLOAD_MB, allowed: ["image", "video"] });
          if (!check.ok) throw new Error(check.reason);
        }
        const memory = await Data.createMemory({
          title: document.getElementById("mTitle").value.trim(),
          description: document.getElementById("mDescription").value.trim(),
          memory_date: document.getElementById("mDate").value,
          location: document.getElementById("mLocation").value.trim(),
          category: document.getElementById("mCategory").value,
          created_by: profile.id,
        }, [...selectedFriends]);

        for (const f of selectedFiles) {
          const type = f.type.startsWith("video") ? "video" : "photo";
          const path = Utils.mediaPath(`memories/${memory.id}`, f);
          await Data.uploadFile(window.TRIOVERSE_CONFIG.BUCKETS.media, path, f);
          await Data.addMemoryMedia(memory.id, type, path);
        }

        root.innerHTML = "";
        Utils.toast("Memory added!", "success");
        page = 0; load();
      } catch (err) {
        console.error(err);
        Utils.toast(err.message || "Could not save memory.", "error");
        submitBtn.disabled = false;
        submitBtn.textContent = "Save Memory";
      }
    });
  });

  load();

  // open a specific memory if linked from Home
  const params = new URLSearchParams(location.search);
  if (params.get("open")) openDetails(params.get("open"));
})();
