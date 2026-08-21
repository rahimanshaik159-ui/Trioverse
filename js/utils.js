// =====================================================================
// TRIOVERSE — SHARED UTILITIES
// =====================================================================

const Utils = {
  // ---- formatting ----
  formatDate(dateStr, opts = {}) {
    if (!dateStr) return "";
    const d = new Date(dateStr);
    return d.toLocaleDateString("en-IN", {
      day: "numeric", month: "short", year: "numeric", ...opts,
    });
  },

  formatTime(dateStr) {
    if (!dateStr) return "";
    const d = new Date(dateStr);
    return d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });
  },

  timeAgo(dateStr) {
    const seconds = Math.floor((Date.now() - new Date(dateStr).getTime()) / 1000);
    const steps = [
      [31536000, "y"], [2592000, "mo"], [86400, "d"], [3600, "h"], [60, "m"],
    ];
    for (const [secs, label] of steps) {
      const val = Math.floor(seconds / secs);
      if (val >= 1) return `${val}${label} ago`;
    }
    return "just now";
  },

  // ---- friendship counter ----
  friendshipDuration(startDateStr) {
    const start = new Date(startDateStr);
    const now = new Date();
    let years = now.getFullYear() - start.getFullYear();
    let months = now.getMonth() - start.getMonth();
    let days = now.getDate() - start.getDate();
    if (days < 0) {
      months -= 1;
      days += new Date(now.getFullYear(), now.getMonth(), 0).getDate();
    }
    if (months < 0) { years -= 1; months += 12; }
    return { years, months, days };
  },

  // ---- birthdays ----
  daysUntilNextBirthday(birthdayStr) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const bday = new Date(birthdayStr);
    let next = new Date(today.getFullYear(), bday.getMonth(), bday.getDate());
    if (next < today) next = new Date(today.getFullYear() + 1, bday.getMonth(), bday.getDate());
    const diffMs = next - today;
    return Math.round(diffMs / 86400000);
  },

  age(birthdayStr) {
    const b = new Date(birthdayStr);
    const now = new Date();
    let age = now.getFullYear() - b.getFullYear();
    const m = now.getMonth() - b.getMonth();
    if (m < 0 || (m === 0 && now.getDate() < b.getDate())) age--;
    return age;
  },

  // ---- misc ----
  debounce(fn, delay = 300) {
    let t;
    return (...args) => {
      clearTimeout(t);
      t = setTimeout(() => fn(...args), delay);
    };
  },

  escapeHtml(str = "") {
    return str.replace(/[&<>"']/g, (c) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    }[c]));
  },

  initials(name = "") {
    return name.trim().split(/\s+/).map((p) => p[0]).slice(0, 2).join("").toUpperCase();
  },

  uuid() {
    return crypto.randomUUID();
  },

  bytesToSize(bytes) {
    if (!bytes) return "0 B";
    const units = ["B", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(1024));
    return `${(bytes / Math.pow(1024, i)).toFixed(1)} ${units[i]}`;
  },

  // ---- toasts ----
  toast(message, type = "info") {
    let host = document.getElementById("tv-toast-host");
    if (!host) {
      host = document.createElement("div");
      host.id = "tv-toast-host";
      host.className = "toast-host";
      document.body.appendChild(host);
    }
    const el = document.createElement("div");
    el.className = `toast toast-${type}`;
    el.textContent = message;
    host.appendChild(el);
    requestAnimationFrame(() => el.classList.add("show"));
    setTimeout(() => {
      el.classList.remove("show");
      setTimeout(() => el.remove(), 300);
    }, 3500);
  },

  // ---- confirm dialog (returns a Promise<boolean>) ----
  confirmDialog(message, { title = "Are you sure?", confirmText = "Delete", danger = true } = {}) {
    return new Promise((resolve) => {
      const overlay = document.createElement("div");
      overlay.className = "modal-overlay";
      overlay.innerHTML = `
        <div class="modal glass-card" role="dialog" aria-modal="true" aria-label="${title}">
          <h3>${title}</h3>
          <p>${Utils.escapeHtml(message)}</p>
          <div class="modal-actions">
            <button class="btn btn-ghost" data-act="cancel">Cancel</button>
            <button class="btn ${danger ? "btn-danger" : "btn-primary"}" data-act="confirm">${confirmText}</button>
          </div>
        </div>`;
      document.body.appendChild(overlay);
      overlay.addEventListener("click", (e) => {
        if (e.target === overlay || e.target.dataset.act === "cancel") {
          overlay.remove(); resolve(false);
        }
        if (e.target.dataset.act === "confirm") {
          overlay.remove(); resolve(true);
        }
      });
    });
  },

  // ---- file validation ----
  validateFile(file, { maxMB = 50, allowed = ["image", "video", "application", "audio", "text"] } = {}) {
    const sizeOk = file.size <= maxMB * 1024 * 1024;
    const type = file.type.split("/")[0];
    const typeOk = allowed.includes(type);
    const dangerousExt = /\.(exe|bat|sh|cmd|msi|apk|js|jar)$/i.test(file.name);
    if (dangerousExt) return { ok: false, reason: "That file type isn't allowed." };
    if (!sizeOk) return { ok: false, reason: `File must be under ${maxMB}MB.` };
    if (!typeOk) return { ok: false, reason: "Unsupported file type." };
    return { ok: true };
  },

  // ---- storage path helper ----
  mediaPath(prefix, file) {
    const ext = file.name.split(".").pop();
    return `${prefix}/${Date.now()}-${crypto.randomUUID()}.${ext}`;
  },

  qs(sel, root = document) { return root.querySelector(sel); },
  qsa(sel, root = document) { return [...root.querySelectorAll(sel)]; },
};

window.Utils = Utils;
