// TraceLab Super Admin Studio · Core Shell, Router, API, Modals & Permissions
window.TraceLabAdmin = (() => {
  "use strict";

  const MODULES = [
    { group: "Overview & Governance", id: "command-centre", num: "01", label: "Command Centre", sub: "Real-time metrics, engagement charts & health", perm: "command:view" },
    { group: "Overview & Governance", id: "analytics", num: "16", label: "Analytics & Reports", sub: "Real D1 time-series metrics & CSV exports", perm: "analytics:view" },
    { group: "Overview & Governance", id: "audit", num: "18", label: "Audit Logs & Revisions", sub: "Immutable change history & version rollback", perm: "audit:view" },

    { group: "Website & Design", id: "page-builder", num: "02", label: "Website Page Builder", sub: "Visual sections, copy, layout & responsive preview", perm: "pages:edit" },
    { group: "Website & Design", id: "dashboard-settings", num: "03", label: "Dashboard Settings", sub: "Navigation, home modules & focus presets", perm: "dashboard:edit" },
    { group: "Website & Design", id: "design-system", num: "13", label: "Design System Manager", sub: "Palette, typography, radii & theme presets", perm: "design:edit" },
    { group: "Website & Design", id: "media", num: "15", label: "Media Library", sub: "Cloudflare R2 assets, previews & cleanup", perm: "media:edit" },

    { group: "Curriculum & Studio", id: "curriculum", num: "04", label: "Course & Curriculum", sub: "Courses, semesters, units, topics & order", perm: "curriculum:edit" },
    { group: "Curriculum & Studio", id: "notes-studio", num: "05", label: "Notes & Content Studio", sub: "Rich topic blocks, drafts, preview & publish", perm: "notes:edit" },
    { group: "Curriculum & Studio", id: "visualizers", num: "06", label: "Visualizer & Labs", sub: "Algorithm steppers, defaults & speed presets", perm: "visualizers:edit" },

    { group: "Assessments & AI", id: "exams", num: "07", label: "Exam & Assessment", sub: "MCQ/descriptive bank, mock sets & analytics", perm: "exams:edit" },
    { group: "Assessments & AI", id: "compiler-ai", num: "08", label: "Compiler & AI Manager", sub: "Languages, templates, limits & AI prompt config", perm: "compiler:edit" },
    { group: "Assessments & AI", id: "daily-learning", num: "09", label: "Daily Learning Manager", sub: "Daily Problem, Daily Gem & Interview Bank", perm: "daily:edit" },
    { group: "Assessments & AI", id: "prompt-vault", num: "10", label: "Prompt Vault Manager", sub: "Prompts, templates & ChatGPT snippets", perm: "prompts:edit" },

    { group: "Access, Comms & Ops", id: "users", num: "11", label: "User & Access", sub: "Students, RBAC roles, XP & restrictions", perm: "users:view" },
    { group: "Access, Comms & Ops", id: "notifications", num: "12", label: "Notifications Centre", sub: "Web & Android targeted broadcasts", perm: "notifications:send" },
    { group: "Access, Comms & Ops", id: "android-manager", num: "14", label: "Android App Manager", sub: "Remote config, APK releases & feature toggles", perm: "android:edit" },
    { group: "Access, Comms & Ops", id: "database-platform", num: "17", label: "Database & Platform", sub: "D1 health, backups, imports & maintenance", perm: "db:health" },
    { group: "Access, Comms & Ops", id: "platform-controls", num: "19", label: "Platform Control", sub: "Maintenance, feature access, course locks & read-only mode", perm: "dashboard:edit" },
  ];

  const PASSCODE_KEY = "tracelab-admin-passcode-session";
  const handlers = new Map();
  let state = {
    actor: null,
    activeModule: (location.hash || "#command-centre").replace(/^#/, "") || "command-centre",
    permissionCatalog: [],
  };

  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  function toast(msg, kind = "ok") {
    const el = document.getElementById("adToast");
    if (!el) return;
    el.textContent = msg;
    el.className = "ad-toast" + (kind === "error" ? " is-error" : " is-ok");
    el.hidden = false;
    clearTimeout(el._tid);
    el._tid = setTimeout(() => { el.hidden = true; }, 3400);
  }

  function hasPerm(perm) {
    const a = state.actor;
    if (!a) return false;
    if (a.isSuperAdmin || (a.permissions || []).includes("*")) return true;
    return !perm || (a.permissions || []).includes(perm);
  }

  async function api(path, options = {}) {
    const apiClient = window.TraceLabAPI;
    const base = apiClient?.state?.baseUrl || "https://tracelab.jyothiradithya6675.workers.dev";
    const headers = { accept: "application/json", ...(options.headers || {}) };
    if (apiClient?.getSession) {
      const s = await apiClient.getSession();
      if (s?.access_token) headers.authorization = "Bearer " + s.access_token;
    }
    try {
      const pass = sessionStorage.getItem(PASSCODE_KEY);
      if (pass) headers.authorization = "Bearer tracelab-admin-passcode." + encodeURIComponent(pass);
    } catch {}
    if (options.body && typeof options.body !== "string" && !(options.body instanceof FormData)) {
      headers["content-type"] = "application/json";
      options = { ...options, body: JSON.stringify(options.body) };
    }
    const res = await fetch(base + path, { ...options, headers });
    const text = await res.text();
    let data = {};
    try { data = text ? JSON.parse(text) : {}; } catch { data = { raw: text }; }
    if (!res.ok) {
      const err = new Error(data.error || "request_failed_" + res.status);
      err.status = res.status;
      err.data = data;
      throw err;
    }
    return data;
  }

  function openModal(html, onBind) {
    const bd = document.getElementById("adModalBackdrop");
    const box = document.getElementById("adModalBox");
    box.innerHTML = html;
    bd.hidden = false;
    if (typeof onBind === "function") onBind(box, closeModal);
  }

  function closeModal() {
    const bd = document.getElementById("adModalBackdrop");
    if (bd) bd.hidden = true;
  }

  function confirmDialog({ title, message, confirmLabel = "Confirm", danger = false }) {
    return new Promise((resolve) => {
      openModal(
        `<h3 style="margin:0;font-family:var(--ad-display)">${esc(title)}</h3>` +
        `<p style="margin:0;color:var(--ad-muted);font-size:14px">${esc(message)}</p>` +
        `<div style="display:flex;justify-content:flex-end;gap:8px;margin-top:8px">` +
        `<button type="button" class="ad-btn" data-act="cancel">Cancel</button>` +
        `<button type="button" class="ad-btn ${danger ? "is-danger" : "is-primary"}" data-act="ok">${esc(confirmLabel)}</button>` +
        `</div>`,
        (box, close) => {
          box.querySelector('[data-act="cancel"]').addEventListener("click", () => { close(); resolve(false); });
          box.querySelector('[data-act="ok"]').addEventListener("click", () => { close(); resolve(true); });
        }
      );
    });
  }

  function renderSidebar() {
    const nav = document.getElementById("adSidebarNav");
    if (!nav) return;
    const query = (document.getElementById("adNavSearch")?.value || "").trim().toLowerCase();
    const groups = [];
    for (const m of MODULES) {
      if (query && !(m.label + " " + m.sub + " " + m.group).toLowerCase().includes(query)) continue;
      let g = groups.find((x) => x.name === m.group);
      if (!g) { g = { name: m.group, items: [] }; groups.push(g); }
      g.items.push(m);
    }
    nav.innerHTML = groups.map((g) => {
      const btns = g.items.map((m) => {
        const active = m.id === state.activeModule;
        const allowed = hasPerm(m.perm);
        return `<button type="button" class="ad-nav-btn ${active ? "is-active" : ""}" data-mod="${esc(m.id)}" ${allowed ? "" : 'aria-disabled="true"'}>` +
          `<span class="ad-nav-left"><span class="ad-nav-num">${m.num}</span><span>${esc(m.label)}</span></span>` +
          `${allowed ? "" : '<span class="ad-nav-pill">Restricted</span>'}` +
          `</button>`;
      }).join("");
      return `<section class="ad-nav-group"><div class="ad-nav-label">${esc(g.name)}<span>${g.items.length}</span></div>${btns}</section>`;
    }).join("") || '<p class="ad-nav-empty">No matching admin tools.</p>';

    nav.querySelectorAll("[data-mod]").forEach((b) => {
      b.addEventListener("click", () => navigate(b.dataset.mod));
    });
  }

  async function navigate(modId) {
    const mod = MODULES.find((m) => m.id === modId) || MODULES[0];
    state.activeModule = mod.id;
    try { history.replaceState(null, "", "#" + mod.id); } catch {}
    document.body.classList.remove("ad-sidebar-open");
    document.getElementById("adModuleTitle").textContent = mod.label;
    document.getElementById("adModuleSub").textContent = mod.sub;
    renderSidebar();

    const host = document.getElementById("adWorkspace");
    if (!hasPerm(mod.perm)) {
      host.innerHTML = `<div class="ad-card"><h3>Restricted Module</h3><p style="color:var(--ad-muted)">Your role (<strong>${esc(state.actor?.roleKey)}</strong>) does not include permission <code>${esc(mod.perm)}</code>.</p></div>`;
      return;
    }

    const fn = handlers.get(mod.id);
    if (!fn) {
      host.innerHTML = `<div class="ad-card"><span class="ad-badge is-accent">MODULE ${esc(mod.num)} · SCHEDULED IN NEXT PHASE</span><h2 style="margin:12px 0 6px">${esc(mod.label)}</h2><p style="color:var(--ad-muted)">${esc(mod.sub)} is queued for the upcoming phase implementation on branch <code>migration/cloudflare-full-stack</code>.</p></div>`;
      return;
    }
    host.innerHTML = `<div class="ad-card"><p style="color:var(--ad-muted)">Loading ${esc(mod.label)}…</p></div>`;
    try {
      await fn(host, apiCtx);
    } catch (err) {
      host.innerHTML = `<div class="ad-card"><h3 style="color:var(--ad-red)">Failed to load ${esc(mod.label)}</h3><p>${esc(err.message || "Unexpected error")}</p></div>`;
    }
  }

  const apiCtx = {
    api,
    esc,
    toast,
    hasPerm,
    openModal,
    closeModal,
    confirmDialog,
    navigate,
    getState: () => state,
  };

  function registerModule(id, handler) {
    handlers.set(id, handler);
  }

  async function boot() {
    document.getElementById("adMenuToggle")?.addEventListener("click", () => document.body.classList.toggle("ad-sidebar-open"));
    document.getElementById("adNavSearch")?.addEventListener("input", renderSidebar);
    document.getElementById("adSideBackdrop")?.addEventListener("click", () => document.body.classList.remove("ad-sidebar-open"));
    document.getElementById("adThemeBtn")?.addEventListener("click", () => {
      const cur = document.documentElement.getAttribute("data-admin-theme") === "dark" ? "dark" : "light";
      const next = cur === "dark" ? "light" : "dark";
      document.documentElement.setAttribute("data-admin-theme", next);
      try { localStorage.setItem("tracelab-admin-theme", next); } catch {}
    });
    document.getElementById("adModalBackdrop")?.addEventListener("click", (e) => {
      if (e.target.id === "adModalBackdrop") closeModal();
    });
    document.getElementById("adRefreshBtn")?.addEventListener("click", () => navigate(state.activeModule));
    document.getElementById("adSignOutBtn")?.addEventListener("click", async () => {
      try { sessionStorage.removeItem(PASSCODE_KEY); } catch {}
      try { await window.TraceLabAPI?.getSupabase?.()?.auth.signOut(); } catch {}
      location.reload();
    });
    document.getElementById("adPasscodeForm")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const val = document.getElementById("adPasscodeInput").value.trim();
      if (!val) return;
      try { sessionStorage.setItem(PASSCODE_KEY, val); } catch {}
      await tryAuthenticate();
    });

    const gateErr = document.getElementById("adGateError");
    const gateMsg = document.getElementById("adGateMsg");
    const showGateFeedback = (msg, isErr = false) => {
      if (gateErr) { gateErr.hidden = !isErr; gateErr.textContent = isErr ? msg : ""; }
      if (gateMsg) { gateMsg.hidden = isErr || !msg; gateMsg.textContent = isErr ? "" : msg; }
    };

    document.getElementById("adEmailLoginForm")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      showGateFeedback("", false);
      const email = document.getElementById("adEmailInput")?.value.trim() || "";
      const password = document.getElementById("adPasswordInput")?.value || "";
      const sb = window.TraceLabAPI?.getSupabase?.();
      if (!sb) { showGateFeedback("Authentication client unavailable. Refresh and retry.", true); return; }
      const btn = document.getElementById("adEmailSubmitBtn");
      if (btn) { btn.disabled = true; btn.textContent = "Verifying Admin Credentials…"; }
      try {
        const { error } = await sb.auth.signInWithPassword({ email, password });
        if (error) throw error;
        await tryAuthenticate();
      } catch (err) {
        showGateFeedback(err?.message || "Invalid email or password. If you usually sign in with Google, use Google below or click 'Forgot / Set password?'.", true);
      } finally {
        if (btn) { btn.disabled = false; btn.textContent = "Sign In to Super Admin Studio →"; }
      }
    });

    document.getElementById("adForgotPwBtn")?.addEventListener("click", async () => {
      showGateFeedback("", false);
      const email = document.getElementById("adEmailInput")?.value.trim() || "";
      if (!email) { showGateFeedback("Enter your admin email address first, then click Forgot / Set password.", true); return; }
      const sb = window.TraceLabAPI?.getSupabase?.();
      if (!sb) return;
      try {
        const redir = new URL("login.html?recovery=1&next=admin.html", window.location.href).toString();
        const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: redir });
        if (error) throw error;
        showGateFeedback("Password setup / reset email sent to " + email + ". Follow the link to set your admin password.", false);
      } catch (err) {
        showGateFeedback(err?.message || "Could not send password reset email.", true);
      }
    });

    const startOAuth = async (provider) => {
      showGateFeedback("", false);
      const sb = window.TraceLabAPI?.getSupabase?.();
      if (!sb) { showGateFeedback("Authentication client unavailable.", true); return; }
      try {
        const { error } = await sb.auth.signInWithOAuth({
          provider,
          options: { redirectTo: window.location.origin + window.location.pathname }
        });
        if (error) throw error;
      } catch (err) {
        showGateFeedback(err?.message || `${provider} sign-in failed to start.`, true);
      }
    };
    document.getElementById("adGoogleBtn")?.addEventListener("click", () => startOAuth("google"));
    document.getElementById("adGithubBtn")?.addEventListener("click", () => startOAuth("github"));

    // Also auto-unlock when OAuth hash redirects back onto /admin
    window.TraceLabAPI?.getSupabase?.()?.auth.onAuthStateChange((ev) => {
      if (ev === "SIGNED_IN" || ev === "TOKEN_REFRESHED") tryAuthenticate();
    });

    await tryAuthenticate();
  }

  async function tryAuthenticate() {
    const gate = document.getElementById("adAuthGate");
    const shell = document.getElementById("adShell");
    const errBox = document.getElementById("adGateError");
    errBox.hidden = true;
    try {
      const res = await api("/api/v1/admin/me");
      state.actor = res.actor;
      state.permissionCatalog = res.permissionCatalog || [];
      gate.hidden = true;
      shell.hidden = false;
      document.getElementById("adActorEmail").textContent = res.actor.email || res.actor.fullName;
      document.getElementById("adRoleBadge").textContent = (res.actor.roleKey || res.actor.role || "admin").replace(/_/g, " ");
      navigate(state.activeModule);
    } catch (err) {
      shell.hidden = true;
      gate.hidden = false;
      try { sessionStorage.removeItem(PASSCODE_KEY); } catch {}
      if (err.status === 403) {
        document.getElementById("adGateHeading").textContent = "Administrator Role Required";
        errBox.textContent = err.data?.error === "account_restricted"
          ? "This account is currently restricted: " + (err.data?.reason || "Contact a Super Admin.")
          : "Signed-in account does not hold an authorized admin role.";
        errBox.hidden = false;
      } else if (err.status && err.status !== 401) {
        errBox.textContent = "Error checking admin access: " + err.message;
        errBox.hidden = false;
      }
    }
  }

  window.addEventListener("DOMContentLoaded", boot);
  return { registerModule, api, toast, navigate, getState: () => state };
})();
