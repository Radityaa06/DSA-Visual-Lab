(() => {
 "use strict";
 const $ = (s) => document.querySelector(s);
 const GUEST_KEY = "tracelab-guest-dismissed";
 const LOCAL_READ_KEY = "tracelab-notif-read-v1";
 let signedIn = false, modal = null, dialog = null, lastFocus = null, notifOpen = false;
 let cachedNotifs = [];

 function getClient() {
  if (window.TraceLabAPI?.getSupabase) return window.TraceLabAPI.getSupabase();
  return window.__tracelabSupabaseClient || null;
 }

 const guest = () => !signedIn;

 function loadLocalReadIds() {
  try {
   const raw = localStorage.getItem(LOCAL_READ_KEY);
   return new Set(raw ? JSON.parse(raw) : []);
  } catch { return new Set(); }
 }

 function saveLocalReadIds(set) {
  try { localStorage.setItem(LOCAL_READ_KEY, JSON.stringify([...set].slice(-100))); } catch {}
 }

 function buildModal() {
  if ($("#tlAccessOverlay")) return;
  modal = document.createElement("div");
  modal.id = "tlAccessOverlay";
  modal.className = "tl-access-overlay";
  modal.setAttribute("aria-hidden", "true");
  modal.innerHTML =
   '<section class="tl-access-dialog" role="dialog" aria-modal="true" aria-labelledby="tlAccessTitle" aria-describedby="tlAccessCopy" tabindex="-1">' +
   '<button class="tl-access-close" type="button" aria-label="Close notice">×</button>' +
   '<div class="tl-access-mark"><img src="assets/tracelab-mark.svg?v=9" alt=""></div>' +
   '<div class="tl-access-kicker">TRACELAB SIGN IN</div>' +
   '<h2 id="tlAccessTitle">Welcome to TraceLab Studio.</h2>' +
   '<p class="tl-access-copy" id="tlAccessCopy">Sign in to earn daily check-in XP, sync progress &amp; pinned topics across devices, receive live exam alerts, and collaborate on notes.</p>' +
   '<div class="tl-access-perks">' +
   '<div class="tl-access-perk"><b>Free Learning</b><span>471 Topics</span></div>' +
   '<div class="tl-access-perk"><b>Daily XP</b><span>Streaks &amp; Gems</span></div>' +
   '<div class="tl-access-perk"><b>Cloud Sync</b><span>Bookmarks &amp; Labs</span></div>' +
   '</div>' +
   '<div class="tl-access-notice"><b>Optional Student Account:</b> Sign in anytime with Google, GitHub, or Email to save points &amp; unlock social features.</div>' +
   '<div class="tl-access-actions">' +
   '<button class="tl-access-primary" type="button" data-access="signup">Create free account</button>' +
   '<button class="tl-access-secondary" type="button" data-access="signin">Sign in</button>' +
   '<button class="tl-access-guest" type="button" data-access="guest">Continue as Guest</button>' +
   '</div></section>';
  document.body.appendChild(modal);
  dialog = modal.querySelector(".tl-access-dialog");
  modal.addEventListener("click", (e) => {
   if (e.target === modal || e.target.closest(".tl-access-close") || e.target.closest('[data-access="guest"]')) {
    try { sessionStorage.setItem(GUEST_KEY, "1"); } catch {}
    close();
   }
  });
  modal.querySelector('[data-access="signin"]').addEventListener("click", () => {
   location.href = "login.html";
  });
  modal.querySelector('[data-access="signup"]').addEventListener("click", () => {
   location.href = "login.html?mode=signup";
  });
  document.addEventListener("keydown", (e) => {
   if (!modal.classList.contains("is-open")) return;
   if (e.key === "Escape") {
    try { sessionStorage.setItem(GUEST_KEY, "1"); } catch {}
    close();
   }
  });
 }

 function open(upgrade = false) {
  if (!modal) buildModal();
  lastFocus = document.activeElement;
  dialog.classList.toggle("is-upgrade", upgrade);
  if (upgrade) {
   $("#tlAccessTitle").textContent = "Sign in to save & collaborate.";
   $("#tlAccessCopy").textContent = "Create a free TraceLab account or sign in to earn points, sync across devices, and participate in quizzes and notes.";
  } else {
   $("#tlAccessTitle").textContent = "Welcome to TraceLab Studio.";
  }
  modal.classList.add("is-open");
  modal.setAttribute("aria-hidden", "false");
  document.body.classList.add("tl-access-open");
  dialog.focus();
 }

 function close() {
  if (!modal) return;
  modal.classList.remove("is-open");
  modal.setAttribute("aria-hidden", "true");
  document.body.classList.remove("tl-access-open");
  if (lastFocus?.focus) lastFocus.focus();
 }

 function updateAccountChrome(profile, user) {
  const btn = $("#accountBtn");
  const mobileLink = $(".tl-mobile-account-link");
  const ptsPill = $("#pointsPill");
  const adminBtn = $("#adminBtn");

  if (signedIn && user) {
   const full = profile?.fullName || user.user_metadata?.full_name || user.user_metadata?.name || user.email?.split("@")[0] || "Account";
   const first = String(full).trim().split(/\s+/)[0];
   if (btn) {
    btn.href = "account.html";
    btn.title = `${full} (${user.email || "Signed in"}) · Click for Account & Settings`;
    const span = btn.querySelector("span");
    if (span) span.textContent = first;
   }
   if (mobileLink) {
    mobileLink.href = "account.html";
    const small = mobileLink.querySelector("small");
    if (small) small.textContent = first;
   }
   if (ptsPill) {
    ptsPill.hidden = false;
    ptsPill.textContent = "⚡ " + Number(profile?.points || 0) + " pts";
    ptsPill.title = `Streak: ${Number(profile?.streakDays || 0)} days`;
   }
   if (adminBtn) adminBtn.hidden = !profile?.isAdmin;
  } else {
   if (btn) {
    btn.href = "login.html";
    btn.title = "Sign in to TraceLab";
    const span = btn.querySelector("span");
    if (span) span.textContent = "Sign in";
   }
   if (mobileLink) {
    mobileLink.href = "login.html";
    const small = mobileLink.querySelector("small");
    if (small) small.textContent = "Sign in";
   }
   if (ptsPill) ptsPill.hidden = true;
   if (adminBtn) adminBtn.hidden = true;
  }
 }

 function fmtRelTime(iso) {
  if (!iso) return "now";
  const diff = Math.max(0, Date.now() - Date.parse(iso));
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return mins + "m ago";
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return hrs + "h ago";
  return Math.floor(hrs / 24) + "d ago";
 }

 function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
 }

 function renderNotifications() {
  const badge = $("#notifBadge");
  const listEl = $("#notifList");
  const localReads = loadLocalReadIds();
  const normalized = cachedNotifs.map((n) => ({
   ...n,
   read: signedIn ? !!n.read : localReads.has(n.id),
  }));
  const unread = normalized.filter((n) => !n.read).length;

  if (badge) {
   badge.hidden = unread === 0;
   badge.textContent = unread > 9 ? "9+" : String(unread);
  }
  if (!listEl) return;
  if (!normalized.length) {
   listEl.innerHTML = '<div class="muted" style="padding:18px;text-align:center;font-size:12.5px">No notifications yet.</div>';
   return;
  }
  listEl.innerHTML = normalized
   .map(
    (n) =>
     `<button type="button" class="tl-notif-item ${n.read ? "" : "is-unread"}" data-notif-id="${esc(n.id)}" data-notif-link="${esc(n.link || "")}">` +
     `<div class="tl-notif-item-top"><span class="tl-notif-kind">${esc(n.kind || "notice")}</span><span class="tl-notif-time">${esc(fmtRelTime(n.createdAt))}</span></div>` +
     `<b>${esc(n.title)}</b>` +
     `<p>${esc(n.body)}</p>` +
     `</button>`
   )
   .join("");
 }

 async function refreshNotifications() {
  if (!window.TraceLabAPI?.getNotifications) return;
  const data = await window.TraceLabAPI.getNotifications();
  cachedNotifs = Array.isArray(data?.notifications) ? data.notifications : [];
  renderNotifications();
 }

 async function markRead(id) {
  if (signedIn) {
   await window.TraceLabAPI?.markNotificationRead({ id });
  } else {
   const set = loadLocalReadIds();
   set.add(id);
   saveLocalReadIds(set);
  }
  cachedNotifs = cachedNotifs.map((n) => (n.id === id ? { ...n, read: true } : n));
  renderNotifications();
 }

 async function markAllRead() {
  if (signedIn) {
   await window.TraceLabAPI?.markNotificationRead({ all: true });
  } else {
   const set = loadLocalReadIds();
   cachedNotifs.forEach((n) => set.add(n.id));
   saveLocalReadIds(set);
  }
  cachedNotifs = cachedNotifs.map((n) => ({ ...n, read: true }));
  renderNotifications();
 }

 function wireNotifications() {
  const bell = $("#notifBellBtn");
  const pop = $("#tlNotifPopover");
  const markAllBtn = $("#notifMarkAllBtn");
  if (!bell || !pop) return;

  bell.addEventListener("click", async (e) => {
   e.stopPropagation();
   notifOpen = !notifOpen;
   pop.hidden = !notifOpen;
   bell.setAttribute("aria-expanded", String(notifOpen));
   if (notifOpen) await refreshNotifications();
  });

  markAllBtn?.addEventListener("click", (e) => {
   e.stopPropagation();
   markAllRead();
  });

  pop.addEventListener("click", async (e) => {
   const item = e.target.closest("[data-notif-id]");
   if (!item) return;
   const id = item.dataset.notifId;
   const link = item.dataset.notifLink;
   await markRead(id);
   if (link && link.startsWith("#")) {
    const el = document.querySelector(link);
    el?.scrollIntoView({ behavior: "smooth" });
    notifOpen = false;
    pop.hidden = true;
   } else if (link) {
    location.href = link;
   }
  });

  document.addEventListener("click", (e) => {
   if (!notifOpen) return;
   if (!e.target.closest("#tlNotifPopover") && !e.target.closest("#notifBellBtn")) {
    notifOpen = false;
    pop.hidden = true;
    bell.setAttribute("aria-expanded", "false");
   }
  });
 }

 async function applySiteBanner() {
  if (!window.TraceLabAPI?.getSettings) return;
  const settings = await window.TraceLabAPI.getSettings();
  const banner = $("#tlSiteBanner");
  if (banner && settings?.banner?.text) {
   banner.querySelector("[data-banner-text]").textContent = settings.banner.text;
   banner.hidden = false;
  }
 }

 async function init() {
  buildModal();
  wireNotifications();
  const client = getClient();
  let user = null;
  if (client) {
   try {
    const { data } = await client.auth.getSession();
    signedIn = !!data.session;
    user = data.session?.user || null;
   } catch {}
  }
  updateAccountChrome(window.TraceLabAPI?.state?.profile || null, user);

  window.addEventListener("tracelab:auth-change", async (e) => {
   signedIn = !!e.detail?.authenticated;
   updateAccountChrome(e.detail?.profile || null, e.detail?.user || null);
   await refreshNotifications();
  });

  if (!signedIn) {
   let dismissed = false;
   try { dismissed = sessionStorage.getItem(GUEST_KEY) === "1"; } catch {}
   if (!dismissed) open(false);
  }
  await refreshNotifications();
  await applySiteBanner();
 }

 init();
 window.TraceLabAccess = {
  isSignedIn: () => signedIn,
  showUpgrade: () => open(true),
  openSignIn: () => open(false),
  refreshNotifications,
 };
})();
