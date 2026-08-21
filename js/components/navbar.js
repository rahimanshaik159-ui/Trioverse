// =====================================================================
// TRIOVERSE — NAVBAR COMPONENT
// =====================================================================

const NAV_LINKS = [
  { href: "index.html", label: "Home", icon: "🏠" },
  { href: "trio.html", label: "Trio", icon: "👥" },
  { href: "chat.html", label: "Chat", icon: "💬" },
  { href: "memories.html", label: "Memories", icon: "📸" },
];

const MORE_LINKS = [
  { href: "hall-of-fame.html", label: "Hall of Fame", icon: "🏆" },
  { href: "places.html", label: "Places", icon: "📍" },
  { href: "soundtrack.html", label: "Soundtrack", icon: "🎵" },
  { href: "wall.html", label: "Brotherhood Wall", icon: "🧱" },
  { href: "birthdays.html", label: "Birthdays", icon: "🎂" },
  { href: "future.html", label: "Future", icon: "🚀" },
  { href: "time-capsule.html", label: "Time Capsule", icon: "⏳" },
  { href: "vault.html", label: "Private Vault", icon: "🔒" },
  { href: "settings.html", label: "Settings", icon: "⚙️" },
];

function currentPage() {
  return location.pathname.split("/").pop() || "index.html";
}

async function renderNav() {
  const mount = document.getElementById("tv-nav");

  if (!mount) return;

  const page = currentPage();

  mount.innerHTML = `
    <header class="navbar glass-card">

      <a href="index.html" class="brand">
        <span class="brand-mark">T³</span>
        <span class="brand-text">TRIOVERSE</span>
      </a>

      <nav class="nav-links" aria-label="Primary">

        ${NAV_LINKS.map(l => `
          <a
            href="${l.href}"
            class="${page === l.href ? "active" : ""}"
          >
            ${l.label}
          </a>
        `).join("")}

        <div class="nav-more">

          <button
            class="nav-more-btn"
            id="moreBtn"
            type="button"
            aria-haspopup="true"
            aria-expanded="false"
          >
            More ▾
          </button>

          <div
            class="nav-more-menu glass-card"
            id="moreMenu"
            hidden
          >
            ${MORE_LINKS.map(l => `
              <a
                href="${l.href}"
                class="${page === l.href ? "active" : ""}"
              >
                <span class="more-icon">${l.icon}</span>
                <span>${l.label}</span>
              </a>
            `).join("")}
          </div>

        </div>

      </nav>

      <div class="nav-user">
        <span id="navUserName" class="nav-user-name"></span>

        <button
          id="navLogout"
          class="btn btn-ghost btn-sm"
          type="button"
        >
          Logout
        </button>
      </div>

    </header>


    <!-- MOBILE NAVIGATION -->

    <nav class="bottom-nav" aria-label="Mobile navigation">

      ${NAV_LINKS.map(l => `
        <a
          href="${l.href}"
          class="${page === l.href ? "active" : ""}"
        >
          <span>${l.icon}</span>
          ${l.label}
        </a>
      `).join("")}

      <button
        class="bottom-nav-more"
        id="mobileMoreBtn"
        type="button"
      >
        <span>☰</span>
        More
      </button>

    </nav>


    <!-- MOBILE MORE SHEET -->

    <div
      class="mobile-more-sheet"
      id="mobileMoreSheet"
      hidden
    >
      <div class="sheet-panel glass-card">

        <div class="sheet-handle"></div>

        ${MORE_LINKS.map(l => `
          <a
            href="${l.href}"
            class="${page === l.href ? "active" : ""}"
          >
            ${l.icon} ${l.label}
          </a>
        `).join("")}

        <button
          id="mobileLogout"
          class="btn btn-danger btn-block"
          type="button"
        >
          Logout
        </button>

      </div>
    </div>
  `;


  // ================================================================
  // DESKTOP MORE DROPDOWN
  // ================================================================

  const moreBtn = document.getElementById("moreBtn");
  const moreMenu = document.getElementById("moreMenu");

  if (moreBtn && moreMenu) {

    // Always start closed
    moreMenu.hidden = true;
    moreBtn.setAttribute("aria-expanded", "false");

    moreBtn.addEventListener("click", (event) => {

      event.stopPropagation();

      const isOpen = !moreMenu.hidden;

      moreMenu.hidden = isOpen;

      moreBtn.setAttribute(
        "aria-expanded",
        String(!isOpen)
      );
    });


    // Close when clicking outside
    document.addEventListener("click", (event) => {

      if (
        !moreMenu.hidden &&
        !event.target.closest(".nav-more")
      ) {

        moreMenu.hidden = true;

        moreBtn.setAttribute(
          "aria-expanded",
          "false"
        );
      }

    });

  }


  // ================================================================
  // MOBILE MORE MENU
  // ================================================================

  const mobileMoreBtn =
    document.getElementById("mobileMoreBtn");

  const sheet =
    document.getElementById("mobileMoreSheet");

  if (mobileMoreBtn && sheet) {

    mobileMoreBtn.addEventListener("click", (event) => {

      event.stopPropagation();

      sheet.hidden = !sheet.hidden;

    });


    sheet.addEventListener("click", (event) => {

      if (event.target === sheet) {
        sheet.hidden = true;
      }

    });

  }


  // ================================================================
  // LOGOUT
  // ================================================================

  document
    .getElementById("navLogout")
    ?.addEventListener("click", () => Auth.logout());

  document
    .getElementById("mobileLogout")
    ?.addEventListener("click", () => Auth.logout());


  // ================================================================
  // USER NAME
  // ================================================================

  try {

    const profile = await Auth.currentProfile();

    if (profile) {

      const nameEl =
        document.getElementById("navUserName");

      if (nameEl) {
        nameEl.textContent = profile.nickname;
      }

    }

  } catch (error) {

    console.error(
      "[TRIOVERSE] Failed to load profile:",
      error
    );

  }

}


// ================================================================
// INITIALIZE NAVBAR
// ================================================================

window.renderNav = renderNav;

document.addEventListener(
  "DOMContentLoaded",
  renderNav
);


// ================================================================
// SERVICE WORKER
// Temporarily disabled while developing.
// ================================================================

// if ("serviceWorker" in navigator) {
//   window.addEventListener("load", () => {
//     navigator.serviceWorker.register("service-worker.js")
//       .catch(() => {});
//   });
// }