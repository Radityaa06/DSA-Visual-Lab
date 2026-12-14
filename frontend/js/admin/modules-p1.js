// TraceLab Super Admin Studio · Phase 1 Modules (Command Centre, Users & RBAC, Audit Logs & Revisions)
(() => {
  const Admin = window.TraceLabAdmin;
  if (!Admin) return;

  // ── 1. Command Centre ───────────────────────────────────────────────
  Admin.registerModule("command-centre", async (host, ctx) => {
    const data = await ctx.api("/api/v1/admin/command-centre");
    const k = data.kpis || {};
    const h = data.health || {};
    const series = data.series14d || [];
    const maxVal = Math.max(1, ...series.map((d) => Math.max(d.checkins, d.quizAttempts, d.registrations)));

    const chartBars = series.map((d) => {
      const hChk = Math.round((d.checkins / maxVal) * 100);
      const hQuiz = Math.round((d.quizAttempts / maxVal) * 100);
      return `<div style="flex:1;display:flex;flex-direction:column;align-items:center;gap:4px;min-width:14px" title="${ctx.esc(d.date)}: ${d.checkins} check-ins, ${d.quizAttempts} quizzes, ${d.registrations} signups">` +
        `<div style="height:110px;width:100%;display:flex;align-items:flex-end;justify-content:center;gap:2px">` +
        `<i style="width:45%;height:${Math.max(3, hChk)}%;background:var(--ad-accent);border-radius:3px 3px 0 0;display:block"></i>` +
        `<i style="width:45%;height:${Math.max(3, hQuiz)}%;background:var(--ad-green);border-radius:3px 3px 0 0;display:block"></i>` +
        `</div><span style="font:600 9.5px var(--ad-mono);color:var(--ad-muted)">${ctx.esc(d.date.slice(8))}</span></div>`;
    }).join("");

    const coursesRows = (data.courseCompletions || []).map((c) => {
      return `<div style="display:grid;gap:5px;padding:9px 12px;border-radius:10px;background:var(--ad-surface-2);border:1px solid var(--ad-line)">` +
        `<div style="display:flex;justify-content:space-between;font-size:13px"><b>${ctx.esc(c.code)} · ${ctx.esc(c.name)}</b><span style="font-family:var(--ad-mono);color:var(--ad-muted)">${c.completedTopics} completions / ${c.topicCount} topics</span></div>` +
        `<div class="ad-progress"><i style="width:${Math.min(100, c.topicCount ? Math.round((c.completedTopics / Math.max(1, c.topicCount)) * 100) : 0)}%"></i></div>` +
        `</div>`;
    }).join("");

    const auditItems = (data.recentAudit || []).slice(0, 8).map((a) => `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:9px 0;border-bottom:1px solid var(--ad-line)">
        <div>
          <strong style="font-size:13px">${ctx.esc(a.action)}</strong>
          <div style="font-size:12px;color:var(--ad-muted)">${ctx.esc(a.actor_email || "admin")} · ${ctx.esc(a.resource_type)} ${a.resource_id ? "(" + ctx.esc(a.resource_id) + ")" : ""}</div>
        </div>
        <span style="font:600 11px var(--ad-mono);color:var(--ad-muted);white-space:nowrap">${ctx.esc((a.created_at || "").slice(0, 16).replace("T", " "))}</span>
      </div>
    `).join("") || `<p style="color:var(--ad-muted);margin:0">No administrative actions logged yet.</p>`;

    const alerts = [];
    if (k.pendingModeration > 0) alerts.push({ kind: "is-amber", msg: `${k.pendingModeration} student note(s) awaiting moderation` });
    if (h.maintenanceWeb) alerts.push({ kind: "is-red", msg: "Website Maintenance Mode is currently ON" });
    if (h.maintenanceAndroid) alerts.push({ kind: "is-red", msg: "Android App Maintenance Lock is currently ON" });
    if (!h.r2Bound) alerts.push({ kind: "is-amber", msg: "Cloudflare R2 bucket (MEDIA_BUCKET) not bound yet in wrangler.toml" });
    const controlModules = ctx.modules().filter((module) => module.id !== "command-centre");
    const controlGroups = [...new Set(controlModules.map((module) => module.group))]
      .map((group) => ({
        group,
        modules: controlModules.filter((module) => module.group === group),
      }));

    host.innerHTML = `
      <section class="ad-overview-hero"><div><span class="ad-overview-eyebrow">TRACELAB · ADMINISTRATION</span><h2>Good ${new Date().getHours() < 12 ? "morning" : new Date().getHours() < 18 ? "afternoon" : "evening"}.</h2><p>Your platform at a glance. Review activity, manage learning content, and handle operational issues from one place.</p></div><div class="ad-overview-actions"><button type="button" class="ad-btn is-primary" data-jump="curriculum">Manage courses</button><button type="button" class="ad-btn" data-jump="users">Manage users</button></div></section>
      <div class="ad-section-heading"><div><h3>Platform overview</h3><p>Live figures from your TraceLab database</p></div><span class="ad-live-status"><i></i> Connected</span></div>
      <div class="ad-kpi-grid">
        <div class="ad-kpi"><span>Total registered users</span><strong>${k.totalUsers ?? 0}</strong><small>DAU ${k.dau ?? 0} · WAU ${k.wau ?? 0} · MAU ${k.mau ?? 0}</small></div>
        <div class="ad-kpi"><span>Student experience points</span><strong>${Number(k.totalStudentXp || 0).toLocaleString()}</strong><small>${k.totalTopicCompletions ?? 0} completed topics</small></div>
        <div class="ad-kpi"><span>Published courses</span><strong>${k.publishedCourses ?? 7}</strong><small>${k.totalUnits ?? 42} units · ${k.totalTopics ?? 471} topics</small></div>
        <div class="ad-kpi"><span>Notes and moderation</span><strong>${k.totalNotes ?? 0}</strong><small>${k.pendingModeration ?? 0} pending review</small></div>
        <div class="ad-kpi"><span>Quizzes and attempts</span><strong>${k.totalQuizzes ?? 0}</strong><small>${k.totalQuizAttempts ?? 0} completed attempts</small></div>
        <div class="ad-kpi"><span>Daily learning and prompts</span><strong>${(k.totalDailyProblems ?? 0) + (k.totalDailyGems ?? 0)}</strong><small>${k.totalPrompts ?? 0} prompts · ${k.activeNotifications ?? 0} active alerts</small></div>
      </div>

      ${alerts.length ? `<div class="ad-card" style="padding:14px 18px"><div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center"><strong style="font-size:13px">Action Alerts:</strong>${alerts.map((al) => `<span class="ad-badge ${al.kind}">${ctx.esc(al.msg)}</span>`).join("")}</div></div>` : ""}

      <div class="ad-card" style="padding:16px 20px">
        <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px">
          <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center">
            <span class="ad-badge is-green">API OK</span>
            <span class="ad-badge is-green">D1 DB OK (${h.dbLatencyMs ?? 0} ms)</span>
            <span class="ad-badge ${h.aiBound ? "is-green" : "is-amber"}">${h.aiBound ? "AI Ready" : "AI Fallback"}</span>
            <span class="ad-badge ${h.r2Bound ? "is-green" : "is-amber"}">${h.r2Bound ? "R2 Media Bound" : "R2 Unbound"}</span>
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:8px">
            <button type="button" class="ad-btn is-sm is-primary" data-jump="users">Manage Users</button>
            <button type="button" class="ad-btn is-sm" data-jump="curriculum">Courses</button>
            <button type="button" class="ad-btn is-sm" data-jump="page-builder">Page Builder</button>
            <button type="button" class="ad-btn is-sm" data-jump="audit">Audit Trail</button>
          </div>
        </div>
      </div>

      <section class="ad-card">
        <div class="ad-card-head">
          <div>
            <h3>Website &amp; Android Control Desk</h3>
            <p style="margin:4px 0 0;color:var(--ad-muted);font-size:12px">
              Open the visual editors for site content, courses, exams, AI settings and app configuration. Code releases remain an engineering task.
            </p>
          </div>
          <span class="ad-badge is-accent">One admin workspace · role-protected</span>
        </div>
        ${controlGroups.map(({ group, modules }) => `
          <div style="margin-top:16px">
            <h4 style="margin:0 0 8px;font-size:12px;color:var(--ad-muted);text-transform:uppercase;letter-spacing:.08em">${ctx.esc(group)}</h4>
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:8px">
              ${modules.map((module) => {
                const allowed = ctx.hasPerm(module.perm);
                return `<button type="button" class="ad-btn" data-jump="${ctx.esc(module.id)}" ${allowed ? "" : "disabled"} style="display:flex;flex-direction:column;align-items:flex-start;text-align:left;gap:4px;min-height:74px">
                  <span style="display:flex;width:100%;justify-content:space-between;gap:8px"><strong>${ctx.esc(module.label)}</strong><small>${allowed ? ctx.esc(module.num) : "Locked"}</small></span>
                  <small style="color:var(--ad-muted);font-weight:500">${ctx.esc(module.sub)}</small>
                </button>`;
              }).join("")}
            </div>
          </div>
        `).join("")}
      </section>

      <div class="ad-grid-2">
        <section class="ad-card">
          <div class="ad-card-head">
            <h3>14-Day Activity (Real D1 Check-ins &amp; Quizzes)</h3>
            <div style="display:flex;gap:10px;font-size:11.5px;color:var(--ad-muted)">
              <span><b style="color:var(--ad-accent)">■</b> Check-ins</span>
              <span><b style="color:var(--ad-green)">■</b> Quiz Attempts</span>
            </div>
          </div>
          <div style="display:flex;align-items:flex-end;gap:6px;padding-top:6px">${chartBars}</div>
        </section>

        <section class="ad-card">
          <div class="ad-card-head">
            <h3>Course Completions Breakdown</h3>
            <span class="ad-badge">${k.publishedCourses ?? 7} Courses</span>
          </div>
          <div style="display:grid;gap:8px">${coursesRows}</div>
        </section>
      </div>

      <section class="ad-card">
        <div class="ad-card-head">
          <h3>Recent Administrative Activity</h3>
          <button type="button" class="ad-btn is-sm" data-jump="audit">Open Full Log →</button>
        </div>
        ${auditItems}
      </section>
    `;

    host.querySelectorAll("[data-jump]").forEach((b) => {
      b.addEventListener("click", () => ctx.navigate(b.dataset.jump));
    });

    if (ctx.hasPerm("notes:moderate")) {
      host.insertAdjacentHTML("beforeend", '<section class="ad-card" style="margin-top:14px"><div class="ad-card-head"><div><h3>Community Discussion Moderation</h3><small style="color:var(--ad-muted)">Student discussions awaiting review or flagged by users.</small></div><button type="button" class="ad-btn is-sm" id="ccCommunityRefresh">Refresh Queue</button></div><div id="ccCommunityQueue" style="margin-top:10px"></div></section>');
      const loadCommunityQueue = async () => {
        const target = host.querySelector("#ccCommunityQueue");
        target.textContent = "Loading moderation queue…";
        try {
          const result = await ctx.api("/api/v1/admin/community/moderation");
          const items = result.discussions || [];
          target.innerHTML = items.length ? items.map((item) =>
            '<article style="padding:12px 0;border-bottom:1px solid var(--ad-line)"><div style="display:flex;justify-content:space-between;gap:10px"><b>' + ctx.esc(item.title) + '</b><small>' + ctx.esc(item.subject_code) + ' · ' + ctx.esc(item.status) + ' · ' + Number(item.report_count || 0) + ' reports</small></div><p style="font-size:12px;color:var(--ad-muted);white-space:pre-wrap">' + ctx.esc(item.body) + '</p><div style="display:flex;gap:7px;flex-wrap:wrap"><button type="button" class="ad-btn is-sm is-primary" data-cc-mod-id="' + ctx.esc(item.id) + '" data-cc-mod-status="approved">Approve</button><button type="button" class="ad-btn is-sm" data-cc-mod-id="' + ctx.esc(item.id) + '" data-cc-mod-status="rejected">Reject</button><button type="button" class="ad-btn is-sm is-danger" data-cc-mod-id="' + ctx.esc(item.id) + '" data-cc-mod-status="hidden">Hide</button></div></article>'
          ).join("") : '<p style="font-size:12px;color:var(--ad-muted)">No posts currently need moderation.</p>';
          target.querySelectorAll("[data-cc-mod-id]").forEach((button) => button.addEventListener("click", async () => {
            button.disabled = true;
            try {
              await ctx.api("/api/v1/admin/community/discussions/" + encodeURIComponent(button.dataset.ccModId), { method: "PATCH", body: { status: button.dataset.ccModStatus } });
              ctx.toast("Discussion " + button.dataset.ccModStatus + ".");
              await loadCommunityQueue();
            } catch (err) {
              ctx.toast("Moderation failed: " + err.message, "error");
              button.disabled = false;
            }
          }));
        } catch (err) { target.textContent = "Moderation queue unavailable: " + err.message; }
      };
      host.querySelector("#ccCommunityRefresh").addEventListener("click", loadCommunityQueue);
      await loadCommunityQueue();
    }
  });

  // ── 11. User & Access Management (+ Role Permissions) ───────────────
  let userState = { q: "", role: "all", status: "all", page: 1, tab: "directory" };

  Admin.registerModule("users", async (host, ctx) => {
    async function openUserActivity(userId) {
      const res = await ctx.api(`/api/v1/admin/users/${userId}/activity`);
      const profile = res.user || {};
      ctx.openModal(
        `<h3 style="margin:0">Account activity · ${ctx.esc(profile.full_name || profile.email || userId)}</h3>` +
        `<p style="margin:0;color:var(--ad-muted);font-size:12px">Activity data is provided for review context. Signals do not automatically establish misconduct.</p>` +
        `<pre class="ad-pre">${ctx.esc(JSON.stringify({ quizAttempts: res.quizAttempts, problemSubmissions: res.problemSubmissions, checkins: res.checkins, notes: res.notes, adminHistory: res.adminHistory }, null, 2))}</pre>` +
        `<div style="display:flex;justify-content:flex-end"><button type="button" class="ad-btn" id="mClose">Close</button></div>`,
        (box, close) => box.querySelector("#mClose").addEventListener("click", close)
      );
    }

    function openRestrictionDialog(user, onComplete) {
      const expiryOptions = [
        ["1h", "1 hour"],
        ["24h", "24 hours"],
        ["7d", "7 days"],
        ["30d", "30 days"],
        ["permanent", "Permanent"],
      ];
      ctx.openModal(
        `<h3 style="margin:0">Restrict account · ${ctx.esc(user.fullName || user.email || user.userId)}</h3>` +
        `<p style="margin:0;color:var(--ad-muted);font-size:12px">The account will lose access to learner actions until the selected expiry. Permanent restrictions remain until restored manually.</p>` +
        `<div class="ad-field"><label for="restrictionDuration">Restriction duration</label><select class="ad-select" id="restrictionDuration">${expiryOptions.map(([value, label]) => `<option value="${value}">${label}</option>`).join("")}</select></div>` +
        `<div class="ad-field"><label for="restrictionReason">Reason for restriction</label><textarea class="ad-textarea" id="restrictionReason" maxlength="240" rows="3" placeholder="Add a concise reason for the audit trail"></textarea></div>` +
        `<div style="display:flex;justify-content:flex-end;gap:8px"><button type="button" class="ad-btn" id="restrictionCancel">Cancel</button><button type="button" class="ad-btn is-danger" id="restrictionConfirm">Restrict account</button></div>`,
        (box, close) => {
          box.querySelector("#restrictionCancel").addEventListener("click", close);
          box.querySelector("#restrictionConfirm").addEventListener("click", async () => {
            const duration = box.querySelector("#restrictionDuration").value;
            const msByDuration = { "1h": 60 * 60 * 1000, "24h": 24 * 60 * 60 * 1000, "7d": 7 * 24 * 60 * 60 * 1000, "30d": 30 * 24 * 60 * 60 * 1000 };
            const restrictedUntil = duration === "permanent" ? null : new Date(Date.now() + msByDuration[duration]).toISOString();
            const restrictedReason = box.querySelector("#restrictionReason").value.trim();
            try {
              await ctx.api(`/api/v1/admin/users/${user.userId}`, {
                method: "PATCH",
                body: { isRestricted: true, restrictedReason, restrictedUntil },
              });
              close();
              ctx.toast(duration === "permanent" ? "Permanent restriction applied" : "Temporary restriction applied");
              await onComplete();
            } catch (error) {
              ctx.toast(error.data?.error || error.message, "error");
            }
          });
        }
      );
    }

    async function drawActivityReviews() {
      const data = await ctx.api("/api/v1/admin/activity-reviews");
      const reviews = data.reviews || [];
      host.innerHTML = `
        <div class="ad-tabs">
          <button type="button" class="ad-tab" data-utab="directory">User Directory</button>
          ${ctx.hasPerm("users:roles") ? `<button type="button" class="ad-tab" data-utab="rbac">Roles &amp; RBAC Matrix</button>` : ""}
          <button type="button" class="ad-tab is-active" data-utab="activity-review">Activity Review (${reviews.length})</button>
        </div>
        <section class="ad-card">
          <div class="ad-card-head">
            <div>
              <h3>Signals for manual review</h3>
              <p style="margin:5px 0 0;font-size:12px">Signals identify unusual activity patterns only; they are not proof of misconduct and never restrict accounts automatically.</p>
            </div>
            <span class="ad-badge is-amber">Human review required</span>
          </div>
          ${reviews.length ? `<div class="ad-table-wrap"><table class="ad-table">
            <thead><tr><th>Account</th><th>Signal</th><th>Evidence</th><th>Last seen</th><th>Access</th><th>Review actions</th></tr></thead>
            <tbody>${reviews.map((review) => `
              <tr>
                <td><strong>${ctx.esc(review.fullName)}</strong><div style="font-size:11px;color:var(--ad-muted)">${ctx.esc(review.email || review.userId)}</div></td>
                <td><span class="ad-badge is-amber">${review.signalType === "rapid_quiz_attempts" ? "Rapid quiz attempts" : "Repeated failed submissions"}</span></td>
                <td>${ctx.esc(review.evidence?.description || "")}<div style="font:10px var(--ad-mono);color:var(--ad-muted);margin-top:4px">${Number(review.evidence?.eventCount || 0)} events · ${ctx.esc(review.evidence?.firstEventAt || "")}</div></td>
                <td style="font:10px var(--ad-mono);color:var(--ad-muted)">${ctx.esc((review.lastSeenAt || "").replace("T", " ").slice(0, 16))}</td>
                <td>${review.isRestricted ? `<span class="ad-badge is-red">Restricted</span>` : `<span class="ad-badge is-green">Active</span>`}</td>
                <td><div style="display:flex;gap:5px;flex-wrap:wrap">
                  <button type="button" class="ad-btn is-sm" data-review-activity="${ctx.esc(review.userId)}">Inspect</button>
                  ${ctx.hasPerm("users:restrict") && !review.isRestricted && (review.role !== "super_admin" || ctx.getState().actor?.isSuperAdmin) ? `<button type="button" class="ad-btn is-sm is-danger" data-review-restrict="${ctx.esc(review.userId)}" data-review-name="${ctx.esc(review.fullName)}" data-review-email="${ctx.esc(review.email)}">Restrict</button>` : ""}
                  ${ctx.hasPerm("users:restrict") ? `<button type="button" class="ad-btn is-sm" data-review-close="${ctx.esc(review.id)}" data-review-status="reviewed">Reviewed</button><button type="button" class="ad-btn is-sm" data-review-close="${ctx.esc(review.id)}" data-review-status="dismissed">Dismiss</button>` : ""}
                </div></td>
              </tr>
            `).join("")}</tbody>
          </table></div>` : `<p style="margin:0;padding:16px 0;color:var(--ad-muted)">No activity signals are waiting for review.</p>`}
        </section>
      `;
      host.querySelectorAll("[data-utab]").forEach((button) => button.addEventListener("click", () => { userState.tab = button.dataset.utab; draw(); }));
      host.querySelectorAll("[data-review-activity]").forEach((button) => button.addEventListener("click", () => openUserActivity(button.dataset.reviewActivity)));
      host.querySelectorAll("[data-review-restrict]").forEach((button) => button.addEventListener("click", () => openRestrictionDialog({
        userId: button.dataset.reviewRestrict,
        fullName: button.dataset.reviewName,
        email: button.dataset.reviewEmail,
      }, draw)));
      host.querySelectorAll("[data-review-close]").forEach((button) => button.addEventListener("click", async () => {
        try {
          await ctx.api(`/api/v1/admin/activity-reviews/${button.dataset.reviewClose}`, {
            method: "PATCH",
            body: { status: button.dataset.reviewStatus },
          });
          ctx.toast(button.dataset.reviewStatus === "reviewed" ? "Activity marked reviewed" : "Activity signal dismissed");
          draw();
        } catch (error) {
          ctx.toast(error.data?.error || error.message, "error");
        }
      }));
    }

    async function draw() {
      if (userState.tab === "activity-review") {
        await drawActivityReviews();
        return;
      }
      if (userState.tab === "rbac") {
        const res = await ctx.api("/api/v1/admin/roles");
        const roles = res.roles || [];
        const perms = res.permissions || [];
        const actor = ctx.getState().actor;
        host.innerHTML = `
          <div class="ad-tabs">
            <button type="button" class="ad-tab" data-utab="directory">User Directory</button>
            <button type="button" class="ad-tab is-active" data-utab="rbac">Roles &amp; RBAC Matrix</button>
            <button type="button" class="ad-tab" data-utab="activity-review">Activity Review</button>
          </div>
          <div class="ad-grid-2">
            ${roles.map((r) => {
              const isSuper = r.roleKey === "super_admin";
              return `<div class="ad-card">
                <div class="ad-card-head">
                  <div><h3 style="margin:0">${ctx.esc(r.label)}</h3><small style="color:var(--ad-muted)">${ctx.esc(r.description)}</small></div>
                  <span class="ad-badge is-accent">LVL ${r.hierarchyLevel}</span>
                </div>
                ${isSuper ? `<p class="ad-badge is-green">Full wildcard access (*) · Immutable</p>` : `
                  <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:6px;max-height:240px;overflow-y:auto;padding:4px 0">
                    ${perms.map((p) => `<label style="display:flex;align-items:center;gap:6px;font-size:12px"><input type="checkbox" data-rperm="${ctx.esc(r.roleKey)}" value="${ctx.esc(p.permission_key)}" ${(r.permissions || []).includes(p.permission_key) ? "checked" : ""} ${actor.isSuperAdmin ? "" : "disabled"}><span>${ctx.esc(p.label)}</span></label>`).join("")}
                  </div>
                  ${actor.isSuperAdmin ? `<div style="margin-top:12px"><button type="button" class="ad-btn is-sm is-primary" data-save-role="${ctx.esc(r.roleKey)}">Save ${ctx.esc(r.label)} Permissions</button></div>` : `<p style="font-size:12px;color:var(--ad-muted);margin:8px 0 0">Only Super Admin can edit RBAC policies.</p>`}
                `}
              </div>`;
            }).join("")}
          </div>
        `;
        host.querySelectorAll("[data-utab]").forEach((b) => b.addEventListener("click", () => { userState.tab = b.dataset.utab; draw(); }));
        host.querySelectorAll("[data-save-role]").forEach((btn) => {
          btn.addEventListener("click", async () => {
            const rk = btn.dataset.saveRole;
            const checked = [...host.querySelectorAll(`input[data-rperm="${rk}"]:checked`)].map((i) => i.value);
            try {
              await ctx.api(`/api/v1/admin/roles/${rk}`, { method: "PUT", body: { permissions: checked } });
              ctx.toast(`Updated ${rk} permissions`, "ok");
              draw();
            } catch (e) { ctx.toast(e.message, "error"); }
          });
        });
        return;
      }

      const qs = new URLSearchParams({ q: userState.q, role: userState.role, status: userState.status, page: String(userState.page), limit: "20" });
      const data = await ctx.api("/api/v1/admin/users?" + qs.toString());
      const users = data.users || [];
      const totalPages = Math.max(1, Math.ceil((data.total || 0) / 20));
      const actor = ctx.getState().actor;

      const rows = users.map((u) => `
        <tr>
          <td><b>${ctx.esc(u.fullName)}</b><div style="font-size:12px;color:var(--ad-muted)">${ctx.esc(u.email || u.userId)}</div>${u.activityReviewCount ? `<span class="ad-badge is-amber" style="margin-top:5px">${u.activityReviewCount} signal(s) to review</span>` : ""}</td>
          <td><span class="ad-badge ${u.role === "super_admin" ? "is-accent" : ""}">${ctx.esc(u.role)}</span></td>
          <td style="font-family:var(--ad-mono)"><b>${u.points}</b> XP<div style="font-size:11px;color:var(--ad-muted)">${u.streakDays}d streak</div></td>
          <td style="font-family:var(--ad-mono)">${u.topicsCompleted} topics</td>
          <td>${u.isRestricted ? `<span class="ad-badge is-red">Restricted</span><div style="font-size:10px;color:var(--ad-muted);margin-top:4px">${u.restrictedUntil ? `Until ${ctx.esc(u.restrictedUntil.slice(0, 16).replace("T", " "))}` : "Permanent"}</div>` : `<span class="ad-badge is-green">Active</span>`}</td>
          <td style="font:500 12px var(--ad-mono);color:var(--ad-muted)">${ctx.esc((u.lastActiveAt || "").slice(0, 10))}</td>
          <td>
            <div style="display:flex;gap:5px;flex-wrap:wrap">
              <button type="button" class="ad-btn is-sm" data-uact="${ctx.esc(u.userId)}">Activity</button>
              ${ctx.hasPerm("users:xp") ? `<button type="button" class="ad-btn is-sm" data-uxp="${ctx.esc(u.userId)}" data-uname="${ctx.esc(u.fullName)}">XP</button>` : ""}
              ${ctx.hasPerm("users:roles") ? `<button type="button" class="ad-btn is-sm" data-urole="${ctx.esc(u.userId)}" data-cur="${ctx.esc(u.role)}">Role</button>` : ""}
              ${ctx.hasPerm("users:restrict") && (u.role !== "super_admin" || actor.isSuperAdmin) ? `<button type="button" class="ad-btn is-sm ${u.isRestricted ? "" : "is-danger"}" data-urestrict="${ctx.esc(u.userId)}" data-cur="${u.isRestricted ? "1" : "0"}" data-uname="${ctx.esc(u.fullName)}" data-uemail="${ctx.esc(u.email)}" data-uuntil="${ctx.esc(u.restrictedUntil || "")}">${u.isRestricted ? "Restore" : "Restrict"}</button>` : ""}
              ${ctx.hasPerm("users:restrict") && (u.role !== "super_admin" || actor.isSuperAdmin) ? `<button type="button" class="ad-btn is-sm" data-password-reset="${ctx.esc(u.userId)}" data-uname="${ctx.esc(u.fullName)}" data-uemail="${ctx.esc(u.email)}">Send reset link</button>` : ""}
            </div>
          </td>
        </tr>
      `).join("") || `<tr><td colspan="7" style="text-align:center;color:var(--ad-muted);padding:24px">No users match the active filters.</td></tr>`;

      host.innerHTML = `
        <div class="ad-tabs">
          <button type="button" class="ad-tab is-active" data-utab="directory">User Directory (${data.total || 0})</button>
          ${ctx.hasPerm("users:roles") ? `<button type="button" class="ad-tab" data-utab="rbac">Roles &amp; RBAC Matrix</button>` : ""}
          <button type="button" class="ad-tab" data-utab="activity-review">Activity Review</button>
        </div>
        <div class="ad-card">
          <div class="ad-toolbar">
            <div class="ad-filters">
              <input class="ad-input" id="adUserSearch" placeholder="Search name, email or ID…" value="${ctx.esc(userState.q)}">
              <select class="ad-select" id="adUserRole">
                <option value="all" ${userState.role === "all" ? "selected" : ""}>All Roles</option>
                <option value="student" ${userState.role === "student" ? "selected" : ""}>Student</option>
                <option value="super_admin" ${userState.role === "super_admin" ? "selected" : ""}>Super Admin</option>
                <option value="content_admin" ${userState.role === "content_admin" ? "selected" : ""}>Content Admin</option>
                <option value="exam_admin" ${userState.role === "exam_admin" ? "selected" : ""}>Exam Admin</option>
                <option value="moderator" ${userState.role === "moderator" ? "selected" : ""}>Moderator</option>
                <option value="support_admin" ${userState.role === "support_admin" ? "selected" : ""}>Support Admin</option>
                <option value="analyst" ${userState.role === "analyst" ? "selected" : ""}>Analyst</option>
              </select>
              <select class="ad-select" id="adUserStatus">
                <option value="all" ${userState.status === "all" ? "selected" : ""}>All Status</option>
                <option value="active" ${userState.status === "active" ? "selected" : ""}>Active</option>
                <option value="restricted" ${userState.status === "restricted" ? "selected" : ""}>Restricted</option>
              </select>
              <button type="button" class="ad-btn is-sm is-primary" id="adUserFilterBtn">Apply</button>
            </div>
            <div style="display:flex;gap:6px;align-items:center">
              <button type="button" class="ad-btn is-sm" id="adUserPrev" ${userState.page <= 1 ? "disabled" : ""}>← Prev</button>
              <span style="font:600 12px var(--ad-mono)">Page ${userState.page}/${totalPages}</span>
              <button type="button" class="ad-btn is-sm" id="adUserNext" ${userState.page >= totalPages ? "disabled" : ""}>Next →</button>
            </div>
          </div>
          <div class="ad-table-wrap">
            <table class="ad-table">
              <thead><tr><th>User</th><th>Role</th><th>XP &amp; Streak</th><th>Progress</th><th>Status</th><th>Last Active</th><th>Actions</th></tr></thead>
              <tbody>${rows}</tbody>
            </table>
          </div>
        </div>
      `;

      host.querySelectorAll("[data-utab]").forEach((b) => b.addEventListener("click", () => { userState.tab = b.dataset.utab; draw(); }));
      const applyF = () => {
        userState.q = host.querySelector("#adUserSearch").value.trim();
        userState.role = host.querySelector("#adUserRole").value;
        userState.status = host.querySelector("#adUserStatus").value;
        userState.page = 1;
        draw();
      };
      host.querySelector("#adUserFilterBtn").addEventListener("click", applyF);
      host.querySelector("#adUserSearch").addEventListener("keydown", (e) => { if (e.key === "Enter") applyF(); });
      host.querySelector("#adUserPrev").addEventListener("click", () => { if (userState.page > 1) { userState.page--; draw(); } });
      host.querySelector("#adUserNext").addEventListener("click", () => { if (userState.page < totalPages) { userState.page++; draw(); } });

      host.querySelectorAll("[data-uact]").forEach((b) => b.addEventListener("click", async () => {
        try { await openUserActivity(b.dataset.uact); } catch (error) { ctx.toast(error.data?.error || error.message, "error"); }
      }));

      host.querySelectorAll("[data-password-reset]").forEach((button) => button.addEventListener("click", () => {
        ctx.openModal(
          `<h3 style="margin:0">Send password reset link</h3>` +
          `<p style="margin:0;color:var(--ad-muted);font-size:13px">Send a secure password reset email to <strong>${ctx.esc(button.dataset.uemail)}</strong>. No password is shown to or set by an administrator.</p>` +
          `<div style="display:flex;justify-content:flex-end;gap:8px"><button type="button" class="ad-btn" id="resetCancel">Cancel</button><button type="button" class="ad-btn is-primary" id="resetConfirm">Send reset email</button></div>`,
          (box, close) => {
            box.querySelector("#resetCancel").addEventListener("click", close);
            box.querySelector("#resetConfirm").addEventListener("click", async () => {
              const confirmButton = box.querySelector("#resetConfirm");
              confirmButton.disabled = true;
              confirmButton.textContent = "Sending…";
              try {
                await ctx.api(`/api/v1/admin/users/${button.dataset.passwordReset}/password-reset`, { method: "POST" });
                close();
                ctx.toast("Password reset email sent");
              } catch (error) {
                confirmButton.disabled = false;
                confirmButton.textContent = "Send reset email";
                ctx.toast(error.data?.error || error.message, "error");
              }
            });
          }
        );
      }));

      host.querySelectorAll("[data-uxp]").forEach((b) => b.addEventListener("click", () => {
        ctx.openModal(
          `<h3 style="margin:0">Adjust XP · ${ctx.esc(b.dataset.uname)}</h3>` +
          `<label style="display:grid;gap:6px;font-size:13px">XP Delta (positive to grant, negative to revoke)<input class="ad-input" id="xpDelta" type="number" value="50"></label>` +
          `<div style="display:flex;justify-content:flex-end;gap:8px"><button type="button" class="ad-btn" id="mCan">Cancel</button><button type="button" class="ad-btn is-primary" id="mOk">Apply XP</button></div>`,
          (box, close) => {
            box.querySelector("#mCan").addEventListener("click", close);
            box.querySelector("#mOk").addEventListener("click", async () => {
              const deltaPoints = Number(box.querySelector("#xpDelta").value || 0);
              try {
                await ctx.api(`/api/v1/admin/users/${b.dataset.uxp}`, { method: "PATCH", body: { deltaPoints } });
                close(); ctx.toast("XP updated and logged"); draw();
              } catch (e) { ctx.toast(e.message, "error"); }
            });
          }
        );
      }));

      host.querySelectorAll("[data-urole]").forEach((b) => b.addEventListener("click", () => {
        const cur = b.dataset.cur;
        const roleOpts = ["student", "analyst", "support_admin", "moderator", "exam_admin", "content_admin", ...(actor.isSuperAdmin ? ["super_admin"] : [])];
        ctx.openModal(
          `<h3 style="margin:0">Assign Role</h3>` +
          `<select class="ad-select" id="newRoleSel">${roleOpts.map((r) => `<option value="${r}" ${r === cur ? "selected" : ""}>${r}</option>`).join("")}</select>` +
          `<div style="display:flex;justify-content:flex-end;gap:8px"><button type="button" class="ad-btn" id="mCan">Cancel</button><button type="button" class="ad-btn is-primary" id="mOk">Update Role</button></div>`,
          (box, close) => {
            box.querySelector("#mCan").addEventListener("click", close);
            box.querySelector("#mOk").addEventListener("click", async () => {
              try {
                await ctx.api(`/api/v1/admin/users/${b.dataset.urole}`, { method: "PATCH", body: { role: box.querySelector("#newRoleSel").value } });
                close(); ctx.toast("Role updated"); draw();
              } catch (e) { ctx.toast(e.data?.error || e.message, "error"); }
            });
          }
        );
      }));

      host.querySelectorAll("[data-urestrict]").forEach((b) => b.addEventListener("click", async () => {
        const currentlyRestricted = b.dataset.cur === "1";
        if (!currentlyRestricted) {
          openRestrictionDialog({
            userId: b.dataset.urestrict,
            fullName: b.dataset.uname,
            email: b.dataset.uemail,
          }, draw);
          return;
        }
        const ok = await ctx.confirmDialog({
          title: "Restore user access?",
          message: "This user will regain access to the learning and submission features.",
          confirmLabel: "Restore access",
        });
        if (!ok) return;
        try {
          await ctx.api(`/api/v1/admin/users/${b.dataset.urestrict}`, {
            method: "PATCH",
            body: { isRestricted: false },
          });
          ctx.toast("Access restored");
          draw();
        } catch (e) { ctx.toast(e.data?.error || e.message, "error"); }
      }));
    }
    await draw();
  });

  // ── 18. Audit Logs & Version History ────────────────────────────────
  let auditState = { tab: "logs", resourceType: "all", action: "", actor: "", page: 1 };

  Admin.registerModule("audit", async (host, ctx) => {
    async function draw() {
      if (auditState.tab === "revisions") {
        const res = await ctx.api(`/api/v1/admin/revisions?resourceType=${encodeURIComponent(auditState.resourceType)}`);
        const revs = res.revisions || [];
        host.innerHTML = `
          <div class="ad-tabs">
            <button type="button" class="ad-tab" data-atab="logs">Admin Audit Trail</button>
            <button type="button" class="ad-tab is-active" data-atab="revisions">Content Version History (${revs.length})</button>
          </div>
          <div class="ad-card">
            <div class="ad-toolbar">
              <div class="ad-filters">
                <select class="ad-select" id="revTypeSel">
                  <option value="all" ${auditState.resourceType === "all" ? "selected" : ""}>All Resources</option>
                  <option value="platform_setting" ${auditState.resourceType === "platform_setting" ? "selected" : ""}>Platform Settings</option>
                  <option value="cms_page" ${auditState.resourceType === "cms_page" ? "selected" : ""}>CMS Pages</option>
                  <option value="topic_content" ${auditState.resourceType === "topic_content" ? "selected" : ""}>Topic Notes Content</option>
                </select>
                <button type="button" class="ad-btn is-sm is-primary" id="revFilterBtn">Filter</button>
              </div>
            </div>
            <div class="ad-table-wrap">
              <table class="ad-table">
                <thead><tr><th>Version</th><th>Resource</th><th>Status</th><th>Author</th><th>Timestamp</th><th>Actions</th></tr></thead>
                <tbody>
                  ${revs.map((r) => `<tr>
                    <td><span class="ad-badge is-accent">v${r.version_num}</span></td>
                    <td><b>${ctx.esc(r.resource_type)}</b> · <code>${ctx.esc(r.resource_id)}</code><div style="font-size:12px;color:var(--ad-muted)">${ctx.esc(r.summary || "")}</div></td>
                    <td><span class="ad-badge">${ctx.esc(r.status)}</span></td>
                    <td>${ctx.esc(r.author_email || r.author_id)}</td>
                    <td style="font:500 12px var(--ad-mono)">${ctx.esc((r.created_at || "").slice(0, 19).replace("T", " "))}</td>
                    <td><div style="display:flex;gap:6px"><button type="button" class="ad-btn is-sm" data-view-rev="${ctx.esc(r.id)}">Snapshot</button>${ctx.hasPerm("revisions:restore") ? `<button type="button" class="ad-btn is-sm is-primary" data-rest-rev="${ctx.esc(r.id)}" data-ver="${r.version_num}">Restore</button>` : ""}</div></td>
                  </tr>`).join("") || `<tr><td colspan="6" style="text-align:center;padding:24px;color:var(--ad-muted)">No revisions recorded yet.</td></tr>`}
                </tbody>
              </table>
            </div>
          </div>
        `;
        host.querySelectorAll("[data-atab]").forEach((b) => b.addEventListener("click", () => { auditState.tab = b.dataset.atab; draw(); }));
        host.querySelector("#revFilterBtn").addEventListener("click", () => { auditState.resourceType = host.querySelector("#revTypeSel").value; draw(); });
        host.querySelectorAll("[data-view-rev]").forEach((b) => b.addEventListener("click", () => {
          const item = revs.find((x) => x.id === b.dataset.viewRev);
          let pretty = item?.snapshot_json || "{}";
          try { pretty = JSON.stringify(JSON.parse(pretty), null, 2); } catch {}
          ctx.openModal(`<h3 style="margin:0">Revision v${item?.version_num} · ${ctx.esc(item?.resource_id)}</h3><pre class="ad-pre">${ctx.esc(pretty)}</pre><div style="display:flex;justify-content:flex-end"><button type="button" class="ad-btn" id="mC">Close</button></div>`, (box, c) => box.querySelector("#mC").addEventListener("click", c));
        }));
        host.querySelectorAll("[data-rest-rev]").forEach((b) => b.addEventListener("click", async () => {
          const ok = await ctx.confirmDialog({ title: `Restore Revision v${b.dataset.ver}?`, message: "This publishes the selected snapshot and records a new entry in revision history.", confirmLabel: "Restore Version" });
          if (!ok) return;
          try {
            await ctx.api(`/api/v1/admin/revisions/${b.dataset.restRev}/restore`, { method: "POST" });
            ctx.toast("Revision restored and published");
            draw();
          } catch (e) { ctx.toast(e.data?.error || e.message, "error"); }
        }));
        return;
      }

      const qs = new URLSearchParams({ action: auditState.action, resourceType: auditState.resourceType, actor: auditState.actor, page: String(auditState.page), limit: "30" });
      const data = await ctx.api("/api/v1/admin/audit-logs?" + qs.toString());
      const logs = data.logs || [];

      host.innerHTML = `
        <div class="ad-tabs">
          <button type="button" class="ad-tab is-active" data-atab="logs">Admin Audit Trail (${data.total || 0})</button>
          <button type="button" class="ad-tab" data-atab="revisions">Content Version History</button>
        </div>
        <div class="ad-card">
          <div class="ad-toolbar">
            <div class="ad-filters">
              <input class="ad-input" id="audAction" placeholder="Action filter (e.g. user.update)…" value="${ctx.esc(auditState.action)}">
              <input class="ad-input" id="audActor" placeholder="Actor email…" value="${ctx.esc(auditState.actor)}">
              <button type="button" class="ad-btn is-sm is-primary" id="audApply">Filter</button>
            </div>
          </div>
          <div class="ad-table-wrap">
            <table class="ad-table">
              <thead><tr><th>Action</th><th>Resource</th><th>Actor</th><th>Status</th><th>Timestamp</th><th>Diff</th></tr></thead>
              <tbody>
                ${logs.map((l) => `<tr>
                  <td><b>${ctx.esc(l.action)}</b></td>
                  <td>${ctx.esc(l.resource_type)} ${l.resource_id ? `<code>${ctx.esc(l.resource_id)}</code>` : ""}</td>
                  <td>${ctx.esc(l.actor_email || l.actor_id)} <span class="ad-badge">${ctx.esc(l.actor_role)}</span></td>
                  <td><span class="ad-badge is-green">${ctx.esc(l.status)}</span></td>
                  <td style="font:500 12px var(--ad-mono)">${ctx.esc((l.created_at || "").slice(0, 19).replace("T", " "))}</td>
                  <td><button type="button" class="ad-btn is-sm" data-diff="${ctx.esc(l.id)}">Compare</button></td>
                </tr>`).join("") || `<tr><td colspan="6" style="text-align:center;padding:24px;color:var(--ad-muted)">No audit logs match filters.</td></tr>`}
              </tbody>
            </table>
          </div>
        </div>
      `;
      host.querySelectorAll("[data-atab]").forEach((b) => b.addEventListener("click", () => { auditState.tab = b.dataset.atab; draw(); }));
      host.querySelector("#audApply").addEventListener("click", () => {
        auditState.action = host.querySelector("#audAction").value.trim();
        auditState.actor = host.querySelector("#audActor").value.trim();
        auditState.page = 1;
        draw();
      });
      host.querySelectorAll("[data-diff]").forEach((b) => b.addEventListener("click", () => {
        const item = logs.find((x) => x.id === b.dataset.diff);
        const fmt = (raw) => { try { return raw ? JSON.stringify(JSON.parse(raw), null, 2) : "null"; } catch { return String(raw); } };
        ctx.openModal(
          `<h3 style="margin:0">Audit Diff · ${ctx.esc(item?.action)}</h3>` +
          `<div class="ad-grid-2"><div><b style="font-size:12px">Previous</b><pre class="ad-pre">${ctx.esc(fmt(item?.previous_json))}</pre></div><div><b style="font-size:12px">New</b><pre class="ad-pre">${ctx.esc(fmt(item?.new_json))}</pre></div></div>` +
          `<div style="display:flex;justify-content:flex-end"><button type="button" class="ad-btn" id="mC">Close</button></div>`,
          (box, c) => box.querySelector("#mC").addEventListener("click", c)
        );
      }));
    }
    await draw();
  });
})();
