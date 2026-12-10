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
   const data = await window.TraceLabAPI.apiFetch("/api/v1/admin/overview");
   $("adminGateCard").hidden = true;
   $("adminWorkspace").hidden = false;
   if (badge) badge.querySelector("span").textContent = "Admin · " + (data.admin?.email || "Active");

   const c = data.counts || {};
   $("mUsers").textContent = c.users ?? 0;
   $("mPoints").textContent = c.totalPoints ?? 0;
   $("mNotifs").textContent = c.notifications ?? 0;
   $("mContent").textContent = `${c.quizzes ?? 0} / ${c.problems ?? 0} / ${c.gems ?? 0}`;

   renderNotifications(data.notifications || []);
   renderUsers(data.users || []);

   if (data.settings) {
    $("bannerText").value = data.settings.banner?.text || "";
    $("semestersJson").value = JSON.stringify(data.settings.semesters || [], null, 2);
    $("examsJson").value = JSON.stringify(data.settings.examDates || [], null, 2);
   }
  } catch (err) {
   $("adminWorkspace").hidden = true;
   $("adminGateCard").hidden = false;
   const msg = err?.message || "access_denied";
   if (badge) badge.querySelector("span").textContent = msg === "authentication_required" ? "Not signed in" : "Access restricted";
   if (msg === "authentication_required") {
    $("adminGateTitle").textContent = "Sign in to open Admin Panel";
    $("adminGateCopy").textContent = "Please sign in with the TraceLab administrator account.";
   } else {
    $("adminGateTitle").textContent = "Administrator access required";
    $("adminGateCopy").textContent = `Your signed-in account does not currently hold the admin role (${msg}).`;
   }
  }
 }

 function renderNotifications(list) {
  const el = $("adminNotifList");
  if (!el) return;
  if (!list.length) {
   el.innerHTML = '<div class="muted" style="font-size:12px">No notifications created yet.</div>';
   return;
  }
  el.innerHTML = list
   .map(
    (n) =>
     `<div class="tl-notif-item">` +
     `<div class="tl-notif-item-top"><span class="tl-notif-kind">${esc(n.kind)}</span>` +
     `<button type="button" data-del-notif="${esc(n.id)}" style="padding:3px 9px;font-size:10.5px">Delete</button></div>` +
     `<b>${esc(n.title)}</b><p>${esc(n.body)}</p></div>`
   )
   .join("");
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
     `<button type="button" data-grant-pts="${esc(u.user_id)}" style="padding:4px 9px;font-size:11px">+50 XP</button>` +
     `<button type="button" data-toggle-role="${esc(u.user_id)}" data-next-role="${isAdmin ? "student" : "admin"}" style="padding:4px 9px;font-size:11px">${isAdmin ? "Make Student" : "Make Admin"}</button>` +
     `</td></tr>`
    );
   })
   .join("");
 }

 document.addEventListener("DOMContentLoaded", () => {
  $("notifForm")?.addEventListener("submit", async (e) => {
   e.preventDefault();
   try {
    await window.TraceLabAPI.apiFetch("/api/v1/admin/notifications", {
     method: "POST",
     body: JSON.stringify({
      title: $("notifTitle").value,
      kind: $("notifKind").value,
      body: $("notifBody").value,
      link: $("notifLink").value || null,
     }),
    });
    e.target.reset();
    showFeedback("Notification published live to all students.");
    await loadOverview();
   } catch (err) {
    showFeedback("Failed to publish notification: " + err.message, true);
   }
  });

  $("settingsForm")?.addEventListener("submit", async (e) => {
   e.preventDefault();
   try {
    const semesters = JSON.parse($("semestersJson").value);
    const examDates = JSON.parse($("examsJson").value);
    const bannerTxt = $("bannerText").value.trim();
    await window.TraceLabAPI.apiFetch("/api/v1/admin/settings", {
     method: "PUT",
     body: JSON.stringify({
      semesters,
      examDates,
      banner: bannerTxt ? { text: bannerTxt } : null,
     }),
    });
    showFeedback("Platform settings saved to Cloudflare D1.");
    await loadOverview();
   } catch (err) {
    showFeedback("Settings error (check JSON formatting): " + err.message, true);
   }
  });

  $("adminNotifList")?.addEventListener("click", async (e) => {
   const btn = e.target.closest("[data-del-notif]");
   if (!btn) return;
   try {
    await window.TraceLabAPI.apiFetch("/api/v1/admin/notifications/" + encodeURIComponent(btn.dataset.delNotif), {
     method: "DELETE",
    });
    showFeedback("Notification deleted.");
    await loadOverview();
   } catch (err) {
    showFeedback("Delete failed: " + err.message, true);
   }
  });

  $("adminUsersBody")?.addEventListener("click", async (e) => {
   const ptsBtn = e.target.closest("[data-grant-pts]");
   if (ptsBtn) {
    try {
     await window.TraceLabAPI.apiFetch("/api/v1/admin/users/" + encodeURIComponent(ptsBtn.dataset.grantPts), {
      method: "PATCH",
      body: JSON.stringify({ deltaPoints: 50 }),
     });
     showFeedback("Granted +50 XP.");
     await loadOverview();
    } catch (err) {
     showFeedback("Update failed: " + err.message, true);
    }
    return;
   }
   const roleBtn = e.target.closest("[data-toggle-role]");
   if (roleBtn) {
    try {
     await window.TraceLabAPI.apiFetch("/api/v1/admin/users/" + encodeURIComponent(roleBtn.dataset.toggleRole), {
      method: "PATCH",
      body: JSON.stringify({ role: roleBtn.dataset.nextRole }),
     });
     showFeedback("User role updated.");
     await loadOverview();
    } catch (err) {
     showFeedback("Role update failed: " + err.message, true);
    }
   }
  });

  $("refreshAdminBtn")?.addEventListener("click", loadOverview);

  $("dailyProblemForm")?.addEventListener("submit", async (e) => {
   e.preventDefault();
   try {
    await window.TraceLabAPI.apiFetch("/api/v1/admin/daily-problem", {
     method: "POST",
     body: JSON.stringify({
      title: $("dpTitle").value,
      subjectCode: $("dpSubject").value,
      difficulty: $("dpDiff").value,
      statement: $("dpStmt").value,
      starterCode: $("dpStarter").value,
     }),
    });
    e.target.reset();
    showFeedback("Daily Problem published for today!");
    await loadOverview();
   } catch (err) {
    showFeedback("Daily Problem error: " + err.message, true);
   }
  });

  $("dailyGemForm")?.addEventListener("submit", async (e) => {
   e.preventDefault();
   try {
    await window.TraceLabAPI.apiFetch("/api/v1/admin/daily-gem", {
     method: "POST",
     body: JSON.stringify({
      title: $("gemTitle").value,
      category: $("gemCat").value,
      summary: $("gemSummary").value,
     }),
    });
    e.target.reset();
    showFeedback("Daily Gem published for today!");
    await loadOverview();
   } catch (err) {
    showFeedback("Daily Gem error: " + err.message, true);
   }
  });

  $("quizCreateForm")?.addEventListener("submit", async (e) => {
   e.preventDefault();
   try {
    const opts = $("qzOpts").value.split(",").map((x) => x.trim()).filter(Boolean);
    await window.TraceLabAPI.apiFetch("/api/v1/admin/quizzes", {
     method: "POST",
     body: JSON.stringify({
      subjectCode: $("qzSub").value,
      question: $("qzQ").value,
      options: opts,
      correctIndex: Number($("qzIdx").value || 0),
      explanation: $("qzExp").value,
     }),
    });
    e.target.reset();
    showFeedback("MCQ added to Exam Center & Quizzes.");
    await loadOverview();
   } catch (err) {
    showFeedback("Quiz error: " + err.message, true);
   }
  });

  $("promptCreateForm")?.addEventListener("submit", async (e) => {
   e.preventDefault();
   try {
    await window.TraceLabAPI.apiFetch("/api/v1/admin/prompts", {
     method: "POST",
     body: JSON.stringify({
      kind: $("pvKind").value,
      subjectCode: $("pvSub").value,
      title: $("pvTitle").value,
      content: $("pvContent").value,
     }),
    });
    e.target.reset();
    showFeedback("Added to Premium Prompts & Templates Vault.");
    await loadOverview();
   } catch (err) {
    showFeedback("Vault error: " + err.message, true);
   }
  });

  window.addEventListener("tracelab:auth-change", loadOverview);
  loadOverview();
 });
})();
