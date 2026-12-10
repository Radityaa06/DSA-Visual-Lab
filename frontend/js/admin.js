(() => {
 "use strict";
 const $ = (id) => document.getElementById(id);

 function showFeedback(msg, isErr = false) {
  const box = $("adminFeedback");
  if (!box) return;
  box.textContent = msg;
  box.className = "tl-account-feedback" + (isErr ? " is-error" : "");
  box.hidden = false;
 }

 function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
 }

 async function loadOverview() {
  const badge = $("adminStatusBadge");
  try {
   const [data, notesRes] = await Promise.all([
    window.TraceLabAPI.apiFetch("/api/v1/admin/overview"),
    window.TraceLabAPI.apiFetch("/api/v1/admin/notes").catch(() => ({ notes: [] })),
   ]);

   $("adminGateCard").hidden = true;
   $("adminWorkspace").hidden = false;
   if (badge) badge.querySelector("span").textContent = "Admin · " + (data.admin?.email || "Active");

   const c = data.counts || {};
   $("mUsers").textContent = c.users ?? 0;
   $("mPoints").textContent = c.totalPoints ?? 0;
   $("mNotifs").textContent = c.notifications ?? 0;
   $("mContent").textContent = `${c.notes ?? 0} / ${c.quizzes ?? 0} / ${c.problems ?? 0}`;

   renderUsers(data.users || []);
   renderNotifications(data.notifications || []);
   renderModerationNotes(notesRes?.notes || []);

   const s = data.settings || {};
   $("webBannerText").value = s.banner?.text || "";
   $("semestersJson").value = JSON.stringify(s.semesters || [], null, 2);
   $("examsJson").value = JSON.stringify(s.examDates || [], null, 2);

   const wc = s.websiteConfig || {};
   $("webHeroBadge").value = wc.heroBadge || "";
   $("webHeroTitle").value = wc.heroTitle || "";
   $("webHeroSub").value = wc.heroSubtitle || "";
   $("webMaintMsg").value = wc.maintenanceMessage || "";
   $("wfMaint").checked = !!wc.maintenanceMode;
   const wf = wc.featureFlags || {};
   $("wfExams").checked = wf.exams !== false;
   $("wfCompiler").checked = wf.compiler !== false;
   $("wfDaily").checked = wf.daily !== false;
   $("wfInterview").checked = wf.interview !== false;
   $("wfVault").checked = wf.vault !== false;
   $("wfCollabNotes").checked = wf.collabNotes !== false;
   $("wfWalkthrough").checked = wf.walkthrough !== false;

   const ac = s.androidConfig || {};
   $("andVerName").value = ac.latestVersionName || "1.2.10";
   $("andVerCode").value = ac.latestVersionCode ?? 20;
   $("andApkUrl").value = ac.apkUrl || "";
   $("andBanner").value = ac.bannerText || "";
   $("andTagline").value = ac.welcomeTagline || "";
   $("andMaintMsg").value = ac.maintenanceMessage || "";
   $("afForceUpdate").checked = !!ac.forceUpdate;
   $("afMaint").checked = !!ac.maintenanceMode;
   const af = ac.featureFlags || {};
   $("afCourses").checked = af.courses !== false;
   $("afStudio").checked = af.studio !== false;
   $("afNotes").checked = af.notes !== false;
  } catch (err) {
   $("adminWorkspace").hidden = true;
   $("adminGateCard").hidden = false;
   const msg = err?.message || "access_denied";
   if (badge) badge.querySelector("span").textContent = msg === "authentication_required" ? "Not signed in" : "Access restricted";
   if (msg === "authentication_required") {
    $("adminGateTitle").textContent = "Sign in to open Unified Admin Console";
    $("adminGateCopy").textContent = "Please sign in with the TraceLab administrator account (`jyothiradithya6675@gmail.com`).";
   } else {
    $("adminGateTitle").textContent = "Administrator access required";
    $("adminGateCopy").textContent = `Your signed-in account does not hold the admin role (${msg}).`;
   }
  }
 }

 function renderUsers(users) {
  const tbody = $("adminUsersBody");
  if (!tbody) return;
  if (!users.length) {
   tbody.innerHTML = '<tr><td colspan="6" class="muted">No user profiles synced yet.</td></tr>';
   return;
  }
  tbody.innerHTML = users
   .map((u) => {
    const isAdmin = u.role === "admin";
    return (
     `<tr>` +
     `<td><b>${esc(u.full_name || "Student")}</b></td>` +
     `<td>${esc(u.email || u.user_id)}</td>` +
     `<td><span class="tl-role-badge ${isAdmin ? "is-admin" : "is-student"}">${esc(u.role)}</span></td>` +
     `<td><strong>${Number(u.points || 0)}</strong></td>` +
     `<td>${Number(u.streak_days || 0)}d</td>` +
     `<td class="row">` +
     `<button type="button" data-grant-pts="${esc(u.user_id)}" style="padding:5px 10px;font-size:12px">+50 XP</button>` +
     `<button type="button" data-toggle-role="${esc(u.user_id)}" data-next-role="${isAdmin ? "student" : "admin"}" style="padding:5px 10px;font-size:12px">${isAdmin ? "Make Student" : "Make Admin"}</button>` +
     `</td></tr>`
    );
   })
   .join("");
 }

 function renderNotifications(list) {
  const el = $("adminNotifList");
  if (!el) return;
  if (!list.length) {
   el.innerHTML = '<div class="muted">No notifications created yet.</div>';
   return;
  }
  el.innerHTML = list
   .map(
    (n) =>
     `<div class="tl-notif-item">` +
     `<div class="tl-notif-item-top"><span class="tl-notif-kind">${esc(n.kind)} · ${esc((n.target_platform || "all").toUpperCase())}</span>` +
     `<button type="button" data-del-notif="${esc(n.id)}" style="padding:4px 9px;font-size:11.5px">Delete</button></div>` +
     `<b>${esc(n.title)}</b><p>${esc(n.body)}</p></div>`
   )
   .join("");
 }

 function renderModerationNotes(notes) {
  const el = $("adminNotesModList");
  if (!el) return;
  if (!notes.length) {
   el.innerHTML = '<div class="muted">No student collaborative notes posted yet.</div>';
   return;
  }
  el.innerHTML = notes
   .map(
    (n) =>
     `<div class="tl-collab-note">` +
     `<div class="tl-collab-meta"><b>${esc(n.subject_code)} · ${esc(n.topic_name)} — by ${esc(n.author_name)} (${esc(n.status)})</b>` +
     `<div class="row">` +
     `<button type="button" data-mod-note="${esc(n.id)}" data-mod-status="${n.status === "approved" ? "hidden" : "approved"}" style="padding:4px 10px;font-size:11.5px">${n.status === "approved" ? "Hide" : "Approve"}</button>` +
     `<button type="button" data-del-note="${esc(n.id)}" style="padding:4px 10px;font-size:11.5px;color:var(--red)">Delete</button>` +
     `</div></div>` +
     `<b>${esc(n.title)}</b><p style="margin:0;font-size:13px">${esc(n.content)}</p></div>`
   )
   .join("");
 }

 document.addEventListener("DOMContentLoaded", () => {
  // Admin tab switcher
  document.getElementById("adminNavTabs")?.addEventListener("click", (e) => {
   const btn = e.target.closest("[data-admin-tab]");
   if (!btn) return;
   const key = btn.dataset.adminTab;
   document.querySelectorAll("[data-admin-tab]").forEach((b) => b.classList.toggle("active", b === btn));
   document.querySelectorAll("[data-admin-panel]").forEach((p) => (p.hidden = p.dataset.adminPanel !== key));
  });

  $("websiteControlForm")?.addEventListener("submit", async (e) => {
   e.preventDefault();
   try {
    const semesters = JSON.parse($("semestersJson").value);
    const examDates = JSON.parse($("examsJson").value);
    const bannerTxt = $("webBannerText").value.trim();
    const websiteConfig = {
     maintenanceMode: $("wfMaint").checked,
     maintenanceMessage: $("webMaintMsg").value.trim(),
     heroBadge: $("webHeroBadge").value.trim(),
     heroTitle: $("webHeroTitle").value.trim(),
     heroSubtitle: $("webHeroSub").value.trim(),
     featureFlags: {
      exams: $("wfExams").checked,
      compiler: $("wfCompiler").checked,
      daily: $("wfDaily").checked,
      interview: $("wfInterview").checked,
      vault: $("wfVault").checked,
      collabNotes: $("wfCollabNotes").checked,
      walkthrough: $("wfWalkthrough").checked,
     },
    };
    await window.TraceLabAPI.apiFetch("/api/v1/admin/settings", {
     method: "PUT",
     body: JSON.stringify({
      banner: bannerTxt ? { text: bannerTxt } : null,
      semesters,
      examDates,
      websiteConfig,
     }),
    });
    showFeedback("Website configuration saved & published live!");
    await loadOverview();
   } catch (err) {
    showFeedback("Failed to save Website controls: " + err.message, true);
   }
  });

  $("androidControlForm")?.addEventListener("submit", async (e) => {
   e.preventDefault();
   try {
    const androidConfig = {
     latestVersionName: $("andVerName").value.trim() || "1.2.10",
     latestVersionCode: Number($("andVerCode").value || 20),
     apkUrl: $("andApkUrl").value.trim(),
     bannerText: $("andBanner").value.trim(),
     welcomeTagline: $("andTagline").value.trim(),
     forceUpdate: $("afForceUpdate").checked,
     maintenanceMode: $("afMaint").checked,
     maintenanceMessage: $("andMaintMsg").value.trim(),
     featureFlags: {
      courses: $("afCourses").checked,
      studio: $("afStudio").checked,
      notes: $("afNotes").checked,
     },
    };
    await window.TraceLabAPI.apiFetch("/api/v1/admin/settings", {
     method: "PUT",
     body: JSON.stringify({ androidConfig }),
    });
    showFeedback("Android App controls pushed live to /api/v1/remote-config?target=android!");
    await loadOverview();
   } catch (err) {
    showFeedback("Failed to push Android controls: " + err.message, true);
   }
  });

  $("notifForm")?.addEventListener("submit", async (e) => {
   e.preventDefault();
   try {
    await window.TraceLabAPI.apiFetch("/api/v1/admin/notifications", {
     method: "POST",
     body: JSON.stringify({
      title: $("notifTitle").value,
      targetPlatform: $("notifPlatform").value,
      kind: $("notifKind").value,
      body: $("notifBody").value,
      link: $("notifLink").value || null,
     }),
    });
    e.target.reset();
    showFeedback("Notification published live!");
    await loadOverview();
   } catch (err) {
    showFeedback("Publish failed: " + err.message, true);
   }
  });

  $("adminNotifList")?.addEventListener("click", async (e) => {
   const btn = e.target.closest("[data-del-notif]");
   if (!btn) return;
   await window.TraceLabAPI.apiFetch("/api/v1/admin/notifications/" + encodeURIComponent(btn.dataset.delNotif), { method: "DELETE" });
   showFeedback("Notification removed.");
   await loadOverview();
  });

  $("adminNotesModList")?.addEventListener("click", async (e) => {
   const m = e.target.closest("[data-mod-note]");
   if (m) {
    await window.TraceLabAPI.apiFetch("/api/v1/admin/notes/" + encodeURIComponent(m.dataset.modNote), {
     method: "PATCH",
     body: JSON.stringify({ status: m.dataset.modStatus }),
    });
    showFeedback("Note moderation status updated.");
    await loadOverview();
    return;
   }
   const d = e.target.closest("[data-del-note]");
   if (d) {
    await window.TraceLabAPI.apiFetch("/api/v1/admin/notes/" + encodeURIComponent(d.dataset.delNote), { method: "DELETE" });
    showFeedback("Note deleted.");
    await loadOverview();
   }
  });

  $("adminUsersBody")?.addEventListener("click", async (e) => {
   const ptsBtn = e.target.closest("[data-grant-pts]");
   if (ptsBtn) {
    await window.TraceLabAPI.apiFetch("/api/v1/admin/users/" + encodeURIComponent(ptsBtn.dataset.grantPts), {
     method: "PATCH",
     body: JSON.stringify({ deltaPoints: 50 }),
    });
    showFeedback("Granted +50 XP.");
    await loadOverview();
    return;
   }
   const roleBtn = e.target.closest("[data-toggle-role]");
   if (roleBtn) {
    await window.TraceLabAPI.apiFetch("/api/v1/admin/users/" + encodeURIComponent(roleBtn.dataset.toggleRole), {
     method: "PATCH",
     body: JSON.stringify({ role: roleBtn.dataset.nextRole }),
    });
    showFeedback("Role updated.");
    await loadOverview();
   }
  });

  $("dailyProblemForm")?.addEventListener("submit", async (e) => {
   e.preventDefault();
   await window.TraceLabAPI.apiFetch("/api/v1/admin/daily-problem", {
    method: "POST",
    body: JSON.stringify({
     title: $("dpTitle").value, subjectCode: $("dpSubject").value, difficulty: $("dpDiff").value,
     statement: $("dpStmt").value, starterCode: $("dpStarter").value,
    }),
   });
   e.target.reset();
   showFeedback("Daily Problem published!");
   await loadOverview();
  });

  $("dailyGemForm")?.addEventListener("submit", async (e) => {
   e.preventDefault();
   await window.TraceLabAPI.apiFetch("/api/v1/admin/daily-gem", {
    method: "POST",
    body: JSON.stringify({ title: $("gemTitle").value, category: $("gemCat").value, summary: $("gemSummary").value }),
   });
   e.target.reset();
   showFeedback("Daily Gem published!");
   await loadOverview();
  });

  $("quizCreateForm")?.addEventListener("submit", async (e) => {
   e.preventDefault();
   const opts = $("qzOpts").value.split(",").map((x) => x.trim()).filter(Boolean);
   await window.TraceLabAPI.apiFetch("/api/v1/admin/quizzes", {
    method: "POST",
    body: JSON.stringify({
     subjectCode: $("qzSub").value, question: $("qzQ").value, options: opts,
     correctIndex: Number($("qzIdx").value || 0), explanation: $("qzExp").value,
    }),
   });
   e.target.reset();
   showFeedback("Exam MCQ added!");
   await loadOverview();
  });

  $("promptCreateForm")?.addEventListener("submit", async (e) => {
   e.preventDefault();
   await window.TraceLabAPI.apiFetch("/api/v1/admin/prompts", {
    method: "POST",
    body: JSON.stringify({ kind: $("pvKind").value, subjectCode: $("pvSub").value, title: $("pvTitle").value, content: $("pvContent").value }),
   });
   e.target.reset();
   showFeedback("Published to Prompt Vault!");
   await loadOverview();
  });

  $("refreshAdminBtn")?.addEventListener("click", loadOverview);
  window.addEventListener("tracelab:auth-change", loadOverview);
  loadOverview();
 });
})();
