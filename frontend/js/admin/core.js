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
      const pass = sessionStorage.getItem("tracelab-admin-passcode-session");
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
    modules: () => MODULES.map(({ id, num, group, label, sub, perm }) => ({
      id,
      num,
      group,
      label,
      sub,
      perm,
    })),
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
      try { sessionStorage.removeItem("tracelab-admin-passcode-session"); } catch {}
      try { await window.TraceLabAPI?.getSupabase?.()?.auth.signOut(); } catch {}
      location.reload();
    });

    const gateErr = document.getElementById("adGateError");
    const gateMsg = document.getElementById("adGateMsg");
    const showGateFeedback = (msg, isErr = false) => {
      if (gateErr) { gateErr.hidden = !isErr; gateErr.textContent = isErr ? msg : ""; }
      if (gateMsg) { gateMsg.hidden = isErr || !msg; gateMsg.textContent = isErr ? "" : msg; }
    };

    const emailLoginForm = document.getElementById("adEmailLoginForm");
    const recoveryForm = document.getElementById("adRecoveryForm");
    const passcodeArea = document.getElementById("adPasscodeArea");
    const passcodeForm = document.getElementById("adPasscodeForm");
    const passcodeInput = document.getElementById("adPasscodeInput");
    const passcodeToggle = document.getElementById("adPasscodeToggle");
    let recoverySessionActive = false;
    const showRecoveryForm = (email = "") => {
      if (emailLoginForm) emailLoginForm.hidden = true;
      if (recoveryForm) recoveryForm.hidden = false;
      if (passcodeArea) passcodeArea.hidden = true;
      if (passcodeForm) passcodeForm.hidden = true;
      passcodeToggle?.setAttribute("aria-expanded", "false");
      document.getElementById("adGateHeading").textContent = "Set a New Password";
      document.getElementById("adGateCopy").textContent = "Choose a new password for your administrator account.";
      if (email) document.getElementById("adEmailInput").value = email;
      showGateFeedback("", false);
    };
    const showSignInForm = () => {
      recoverySessionActive = false;
      if (emailLoginForm) emailLoginForm.hidden = false;
      if (recoveryForm) recoveryForm.hidden = true;
      if (passcodeArea) passcodeArea.hidden = false;
      document.getElementById("adGateHeading").textContent = "Administrator Sign-In";
      document.getElementById("adGateCopy").textContent = "Sign in with an authorized email and password to continue.";
      document.getElementById("adNewPasswordInput").value = "";
      document.getElementById("adConfirmNewPasswordInput").value = "";
      window.history.replaceState(null, "", window.location.pathname);
      showGateFeedback("", false);
    };

    passcodeToggle?.addEventListener("click", () => {
      const isExpanded = passcodeToggle.getAttribute("aria-expanded") === "true";
      passcodeToggle.setAttribute("aria-expanded", String(!isExpanded));
      if (passcodeForm) passcodeForm.hidden = isExpanded;
    });

    const sb = window.TraceLabAPI?.getSupabase?.();
    if (sb) {
      sb.auth.onAuthStateChange((event, session) => {
        if (event === "PASSWORD_RECOVERY") {
          recoverySessionActive = true;
          showRecoveryForm(session?.user?.email || "");
        }
      });
    }

    if (new URLSearchParams(window.location.search).get("recovery") === "1") {
      if (!sb) {
        showRecoveryForm();
        showGateFeedback("Authentication client unavailable. Refresh and request a new reset link.", true);
      } else {
        try {
          const { data, error } = await sb.auth.getSession();
          showRecoveryForm(data?.session?.user?.email || "");
          if (error) showGateFeedback(error.message, true);
        } catch (err) {
          showRecoveryForm();
          showGateFeedback(err?.message || "Could not validate the reset link. Request a new one and try again.", true);
        }
      }
    }

    document.getElementById("adEmailLoginForm")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      showGateFeedback("", false);
      const email = document.getElementById("adEmailInput")?.value.trim() || "";
      const password = document.getElementById("adPasswordInput")?.value || "";
      if (!sb) { showGateFeedback("Authentication client unavailable. Refresh and retry.", true); return; }
      const btn = document.getElementById("adEmailSubmitBtn");
      if (btn) { btn.disabled = true; btn.textContent = "Verifying Admin Credentials…"; }
      try {
        const { error } = await sb.auth.signInWithPassword({ email, password });
        if (error) throw error;
        await tryAuthenticate();
      } catch (err) {
        showGateFeedback(err?.message || "Invalid email or password. Check your credentials and try again.", true);
      } finally {
        if (btn) { btn.disabled = false; btn.textContent = "Sign in to TraceLab Admin →"; }
      }
    });

    passcodeForm?.addEventListener("submit", async (e) => {
      e.preventDefault();
      showGateFeedback("", false);
      const passcode = passcodeInput?.value || "";
      if (!passcode) {
        showGateFeedback("Enter the server admin passcode to unlock the admin workspace.", true);
        return;
      }
      try {
        sessionStorage.setItem("tracelab-admin-passcode-session", passcode);
      } catch {
        showGateFeedback("This browser cannot store a session passcode. Enable session storage or use email/password sign-in.", true);
        return;
      }

      const btn = document.getElementById("adPasscodeSubmitBtn");
      if (btn) { btn.disabled = true; btn.textContent = "Checking…"; }
      try {
        const authenticated = await tryAuthenticate();
        if (authenticated) {
          passcodeInput.value = "";
        } else {
          try { sessionStorage.removeItem("tracelab-admin-passcode-session"); } catch {}
          passcodeInput.value = "";
        }
      } finally {
        if (btn) { btn.disabled = false; btn.textContent = "Unlock"; }
      }
    });

    recoveryForm?.addEventListener("submit", async (e) => {
      e.preventDefault();
      showGateFeedback("", false);
      const password = document.getElementById("adNewPasswordInput").value;
      const confirmation = document.getElementById("adConfirmNewPasswordInput").value;
      if (!recoverySessionActive) {
        showGateFeedback("This reset link is invalid or expired. Request a new reset link from admin sign-in.", true);
        return;
      }
      if (password.length < 6) {
        showGateFeedback("Your new password must be at least 6 characters.", true);
        return;
      }
      if (password !== confirmation) {
        showGateFeedback("The passwords do not match. Please check both fields.", true);
        return;
      }
      if (!sb) {
        showGateFeedback("Authentication client unavailable. Refresh and request a new reset link.", true);
        return;
      }

      const btn = document.getElementById("adRecoverySubmitBtn");
      if (btn) { btn.disabled = true; btn.textContent = "Updating password…"; }
      try {
        const { error } = await sb.auth.updateUser({ password });
        if (error) throw error;
        showSignInForm();
        document.getElementById("adPasswordInput").value = "";
        showGateFeedback("Password updated. Sign in with your new password.", false);
      } catch (err) {
        showGateFeedback(err?.message || "Could not update the password. Request a new reset link and try again.", true);
      } finally {
        if (btn) { btn.disabled = false; btn.textContent = "Set new password →"; }
      }
    });

    document.getElementById("adRecoveryBackBtn")?.addEventListener("click", showSignInForm);

    document.getElementById("adForgotPwBtn")?.addEventListener("click", async (event) => {
      showGateFeedback("", false);
      const btn = event.currentTarget;
      if (btn.disabled) return;
      const email = document.getElementById("adEmailInput")?.value.trim() || "";
      if (!email) { showGateFeedback("Enter your admin email address first, then click Forgot / Set password.", true); return; }
      if (!sb) { showGateFeedback("Authentication client unavailable. Refresh and retry.", true); return; }
      btn.disabled = true;
      btn.textContent = "Sending reset link…";
      try {
        const isLocalHost = ["localhost", "127.0.0.1", "::1"].includes(window.location.hostname);
        const redir = isLocalHost
          ? new URL("https://tracelab.jyothiradithya6675.workers.dev/admin")
          : new URL(window.location.pathname, window.location.origin);
        redir.searchParams.set("recovery", "1");
        const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: redir.toString() });
        if (error) throw error;
        showGateFeedback("If this address belongs to an admin account, a reset link has been sent. It will open the password form here.", false);
      } catch (err) {
        const message = err?.message || "Could not send password reset email.";
        showGateFeedback(/rate.?limit|too many requests/i.test(message)
          ? "Email reset requests are temporarily rate-limited. Check your inbox and spam folder for an earlier link, then wait for the provider's cooldown before trying once more."
          : message, true);
      } finally {
        btn.disabled = false;
        btn.textContent = "Forgot / Set password?";
      }
    });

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
      return true;
    } catch (err) {
      shell.hidden = true;
      gate.hidden = false;
      if (err.status === 403) {
        document.getElementById("adGateHeading").textContent = "Administrator Role Required";
        errBox.textContent = err.data?.error === "account_restricted"
          ? "This account is currently restricted: " + (err.data?.reason || "Contact a Super Admin.")
          : "Signed-in account does not hold an authorized admin role.";
        errBox.hidden = false;
      } else if (err.status && err.status !== 401) {
        errBox.textContent = err.status === 429
          ? "Too many server passcode attempts. Wait for the cooldown before trying again."
          : "Error checking admin access: " + err.message;
        errBox.hidden = false;
      } else {
        const isLocalWorker = ["localhost", "127.0.0.1", "::1"].includes(window.location.hostname) && window.location.port === "8787";
        errBox.textContent = isLocalWorker
          ? "Passcode was not accepted by the local Worker. Set ADMIN_PASSCODE in backend/workers/tracelab/.dev.vars to the same value, then restart Wrangler."
          : "Server passcode was not accepted. Check it or use authorized email/password sign-in.";
        errBox.hidden = false;
      }
      return false;
    }
  }

  window.addEventListener("DOMContentLoaded", boot);
  return { registerModule, api, toast, navigate, getState: () => state };
})();
