// TraceLab Super Admin Studio · Phase 5: Notifications, Android Manager, Media Library, Analytics & Database Ops
(() => {
  "use strict";
  const Admin = window.TraceLabAdmin;
  if (!Admin) return;

  function renderMiniBars(items, labelKey, valueKey, color = "var(--ad-accent)") {
    if (!items || !items.length) return `<p style="color:var(--ad-muted);font-size:13px">No recorded data in this window.</p>`;
    const maxV = Math.max(1, ...items.map((x) => Number(x[valueKey] || 0)));
    return items.map((x) => {
      const val = Number(x[valueKey] || 0);
      const pct = Math.round((val / maxV) * 100);
      return `<div style="margin-bottom:8px">
        <div style="display:flex;justify-content:space-between;font-size:12.5px;margin-bottom:3px"><span>${Admin ? String(x[labelKey]) : x[labelKey]}</span><strong>${val}</strong></div>
        <div class="ad-progress"><i style="width:${pct}%;background:${color}"></i></div>
      </div>`;
    }).join("");
  }

  // Shared media picker hook for Notes Studio & Page Builder
  window.__adPickMedia = () => new Promise((resolve) => {
    Admin.api("/api/v1/admin/media").then((data) => {
      const assets = data.assets || [];
      const bd = document.getElementById("adModalBackdrop");
      const box = document.getElementById("adModalBox");
      if (!bd || !box) { resolve(null); return; }
      const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
      box.innerHTML = `
        <h3>Select Media Asset</h3>
        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:10px;max-height:360px;overflow:auto;margin:12px 0">
          ${assets.map((a) => `
            <button type="button" data-pick-url="${esc(a.public_url)}" style="border:1px solid var(--ad-line);border-radius:10px;padding:8px;background:var(--ad-surface-2);cursor:pointer;text-align:left">
              <img src="${esc(a.public_url)}" alt="${esc(a.alt_text || "")}" style="width:100%;height:80px;object-fit:cover;border-radius:6px;background:#fff">
              <div style="font-size:11.5px;font-weight:700;margin-top:4px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(a.filename)}</div>
            </button>
          `).join("") || `<p style="color:var(--ad-muted)">No uploaded assets yet. Upload images inside Media Library first.</p>`}
        </div>
        <div style="display:flex;justify-content:flex-end"><button type="button" class="ad-btn is-sm" id="pmCancel">Cancel</button></div>
      `;
      bd.hidden = false;
      box.querySelector("#pmCancel").onclick = () => { bd.hidden = true; resolve(null); };
      box.querySelectorAll("[data-pick-url]").forEach((b) => b.onclick = () => { bd.hidden = true; resolve(b.dataset.pickUrl); });
    }).catch(() => resolve(null));
  });

  // ========================================================================
  // MODULE 12: NOTIFICATIONS CENTRE
  // ========================================================================
  Admin.registerModule("notifications", async (host, ctx) => {
    const canSend = ctx.hasPerm("notifications:send");

    async function load() {
      const data = await ctx.api("/api/v1/admin/notifications");
      const list = data.notifications || [];

      host.innerHTML = `
        <div class="ad-grid-2">
          <div class="ad-card">
            <h3>Broadcast / Targeted Notification</h3>
            <form id="ntForm" style="display:flex;flex-direction:column;gap:8px;margin-top:10px">
              <div class="ad-grid-3">
                <div class="ad-field"><label>Platform</label>
                  <select class="ad-select" name="targetPlatform" ${canSend ? "" : "disabled"}>
                    <option value="all">Web + Android</option><option value="website">Website Only</option><option value="android">Android Only</option>
                  </select>
                </div>
                <div class="ad-field"><label>Category</label>
                  <select class="ad-select" name="kind" ${canSend ? "" : "disabled"}>
                    <option value="announcement">Announcement</option><option value="exam">Exam Alert</option><option value="reward">Reward / XP</option><option value="update">App Update</option>
                  </select>
                </div>
                <div class="ad-field"><label>Priority</label>
                  <select class="ad-select" name="priority" ${canSend ? "" : "disabled"}>
                    <option value="normal">Normal</option><option value="high">High</option><option value="urgent">Urgent</option><option value="low">Low</option>
                  </select>
                </div>
              </div>
              <div class="ad-field"><label>Title</label><input class="ad-input" name="title" placeholder="Mid-Term Schedule Published" required ${canSend ? "" : "disabled"}></div>
              <div class="ad-field"><label>Message Body</label><textarea class="ad-textarea" name="body" rows="3" required ${canSend ? "" : "disabled"}></textarea></div>
              <div class="ad-grid-2">
                <div class="ad-field"><label>Target Group / User ID (blank = all)</label><input class="ad-input" name="targetUserId" placeholder="Optional specific user_id" ${canSend ? "" : "disabled"}></div>
                <div class="ad-field"><label>Action Link (optional)</label><input class="ad-input" name="link" placeholder="index.html?course=CSE205" ${canSend ? "" : "disabled"}></div>
              </div>
              <div class="ad-grid-2">
                <div class="ad-field"><label>Schedule Publish (optional)</label><input class="ad-input" type="datetime-local" name="scheduledFor" ${canSend ? "" : "disabled"}></div>
                <div class="ad-field"><label>Expires At (optional)</label><input class="ad-input" type="datetime-local" name="expiresAt" ${canSend ? "" : "disabled"}></div>
              </div>
              ${canSend ? `<button type="submit" class="ad-btn is-primary">Send Notification</button>` : ""}
            </form>
          </div>

          <div class="ad-card">
            <h3>Notification History &amp; Read Analytics (${list.length})</h3>
            <div style="display:flex;flex-direction:column;gap:8px;margin-top:10px;max-height:520px;overflow:auto">
              ${list.map((n) => `
                <div style="padding:10px;border:1px solid var(--ad-line);border-radius:10px">
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:6px">
                    <div>
                      <span class="ad-badge is-blue">${ctx.esc(n.target_platform)}</span>
                      <span class="ad-badge is-gray">${ctx.esc(n.kind)}</span>
                      <span class="ad-badge ${Number(n.is_active) === 1 ? "is-green" : "is-red"}">${Number(n.is_active) === 1 ? "Active" : "Paused"}</span>
                    </div>
                    <strong style="font-size:12px;color:var(--ad-muted)">${Number(n.read_count || 0)} reads</strong>
                  </div>
                  <div style="font-weight:700;margin-top:6px">${ctx.esc(n.title)}</div>
                  <div style="font-size:12.5px;color:var(--ad-muted);margin-top:2px">${ctx.esc(n.body)}</div>
                  ${canSend ? `
                    <div style="display:flex;gap:6px;margin-top:8px">
                      <button class="ad-btn is-sm" data-nt-toggle="${ctx.esc(n.id)}" data-cur="${n.is_active}">${Number(n.is_active) === 1 ? "Pause" : "Activate"}</button>
                      <button class="ad-btn is-sm is-danger" data-nt-del="${ctx.esc(n.id)}">Delete</button>
                    </div>
                  ` : ""}
                </div>
              `).join("") || `<p style="color:var(--ad-muted)">No notifications sent yet.</p>`}
            </div>
          </div>
        </div>
      `;

      host.querySelector("#ntForm")?.addEventListener("submit", async (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        await ctx.api("/api/v1/admin/notifications/broadcast", {
          method: "POST",
          body: {
            targetPlatform: fd.get("targetPlatform"),
            kind: fd.get("kind"),
            priority: fd.get("priority"),
            title: fd.get("title"),
            body: fd.get("body"),
            targetUserId: fd.get("targetUserId") || null,
            link: fd.get("link") || null,
            scheduledFor: fd.get("scheduledFor") || null,
            expiresAt: fd.get("expiresAt") || null,
          }
        });
        ctx.toast("Notification sent & logged.");
        await load();
      });

      host.querySelectorAll("[data-nt-toggle]").forEach((b) => b.addEventListener("click", async () => {
        await ctx.api(`/api/v1/admin/notifications/${encodeURIComponent(b.dataset.ntToggle)}`, {
          method: "PATCH",
          body: { isActive: b.dataset.cur !== "1" }
        });
        ctx.toast("Notification state updated.");
        await load();
      }));

      host.querySelectorAll("[data-nt-del]").forEach((b) => b.addEventListener("click", async () => {
        if (!await ctx.confirmDialog({ title: "Delete Notification?", message: "Delete this notification from history?", confirmLabel: "Delete", danger: true })) return;
        await ctx.api(`/api/v1/admin/notifications/${encodeURIComponent(b.dataset.ntDel)}`, { method: "DELETE" });
        ctx.toast("Notification deleted.");
        await load();
      }));
    }

    await load();
  });

  // ========================================================================
  // MODULE 14: ANDROID APP MANAGER
  // ========================================================================
  Admin.registerModule("android-manager", async (host, ctx) => {
    const canWrite = ctx.hasPerm("android:edit");
    const data = await ctx.api("/api/v1/admin/android");
    const ac = JSON.parse(JSON.stringify(data.config || {}));
    const ff = ac.featureFlags || {};
    const rawAndroidContent =
      ac.androidContent && typeof ac.androidContent === "object" && !Array.isArray(ac.androidContent)
        ? ac.androidContent
        : { featuredTip: "Practice DSA dry runs offline anytime." };
    const androidContentEntries = Object.entries(rawAndroidContent)
      .filter(([, value]) => ["string", "number", "boolean"].includes(typeof value))
      .map(([key, value]) => [String(key), String(value)]);
    const structuredAndroidContent = Object.fromEntries(
      Object.entries(rawAndroidContent).filter(([, value]) =>
        value !== null && typeof value === "object",
      ),
    );
    if (!androidContentEntries.length && !Object.keys(structuredAndroidContent).length) {
      androidContentEntries.push(["featuredTip", "Practice DSA dry runs offline anytime."]);
    }

    host.innerHTML = `
      <div class="ad-card" style="margin-bottom:14px;background:var(--ad-amber-soft);border-color:rgba(217,119,6,.3)">
        <strong>Remote Config vs Native Release Boundary</strong>
        <p style="margin:4px 0 0;font-size:13px">${ctx.esc(data.boundaryNotice || "")}</p>
      </div>

      <form id="amForm" class="ad-grid-2">
        <div class="ad-card">
          <h3 style="margin-bottom:10px">APK Release Metadata &amp; Update Prompts</h3>
          <div style="display:flex;flex-direction:column;gap:8px">
            <div class="ad-grid-2">
              <div class="ad-field"><label>Latest Version Name</label><input class="ad-input" name="latestVersionName" value="${ctx.esc(ac.latestVersionName || "1.2.9")}" ${canWrite ? "" : "disabled"}></div>
              <div class="ad-field"><label>Version Code</label><input class="ad-input" type="number" name="latestVersionCode" value="${Number(ac.latestVersionCode || 20)}" ${canWrite ? "" : "disabled"}></div>
            </div>
            <div class="ad-field"><label>APK Download URL (HTTPS)</label><input class="ad-input" type="url" name="apkUrl" value="${ctx.esc(ac.apkUrl || "")}" ${canWrite ? "" : "disabled"}></div>
            <div class="ad-field"><label>Update Notes / Prompt</label><textarea class="ad-textarea" name="updateMessage" rows="2" ${canWrite ? "" : "disabled"}>${ctx.esc(ac.updateMessage || "")}</textarea></div>
            <label style="display:flex;align-items:center;gap:8px;padding:8px;border:1px solid var(--ad-line);border-radius:8px;font-size:13px">
              <input type="checkbox" name="forceUpdate" ${ac.forceUpdate ? "checked" : ""} ${canWrite ? "" : "disabled"}> Require APK Update Prompt on Older Builds
            </label>
            <label style="display:flex;align-items:center;gap:8px;padding:8px;border:1px solid var(--ad-line);border-radius:8px;font-size:13px;background:var(--ad-red-soft)">
              <input type="checkbox" name="maintenanceMode" ${ac.maintenanceMode ? "checked" : ""} ${canWrite ? "" : "disabled"}> Enable Android App Maintenance Lock
            </label>
            <div class="ad-field"><label>Maintenance Screen Message</label><textarea class="ad-textarea" name="maintenanceMessage" rows="2" ${canWrite ? "" : "disabled"}>${ctx.esc(ac.maintenanceMessage || "")}</textarea></div>
          </div>
        </div>

        <div class="ad-card">
          <h3 style="margin-bottom:10px">In-App Tagline, Banners &amp; Feature Flags</h3>
          <div style="display:flex;flex-direction:column;gap:8px">
            <div class="ad-field"><label>Welcome Tagline</label><input class="ad-input" name="welcomeTagline" value="${ctx.esc(ac.welcomeTagline || "TraceLab Android Studio")}" ${canWrite ? "" : "disabled"}></div>
            <div class="ad-field"><label>Top In-App Banner Copy (blank = use active platform alert)</label><input class="ad-input" name="bannerText" value="${ctx.esc(ac.bannerText || "")}" ${canWrite ? "" : "disabled"}></div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:4px 0;font-size:13px">
              <label style="display:flex;align-items:center;gap:6px"><input type="checkbox" name="ff_courses" ${ff.courses !== false ? "checked" : ""} ${canWrite ? "" : "disabled"}> Courses Tab</label>
              <label style="display:flex;align-items:center;gap:6px"><input type="checkbox" name="ff_studio" ${ff.studio !== false ? "checked" : ""} ${canWrite ? "" : "disabled"}> Studio Tab</label>
              <label style="display:flex;align-items:center;gap:6px"><input type="checkbox" name="ff_notes" ${ff.notes !== false ? "checked" : ""} ${canWrite ? "" : "disabled"}> Notes Tab</label>
              <label style="display:flex;align-items:center;gap:6px"><input type="checkbox" name="ff_examCenter" ${ff.examCenter !== false ? "checked" : ""} ${canWrite ? "" : "disabled"}> Exam Center</label>
              <label style="display:flex;align-items:center;gap:6px"><input type="checkbox" name="ff_compiler" ${ff.compiler !== false ? "checked" : ""} ${canWrite ? "" : "disabled"}> Mobile Compiler</label>
            </div>
            <div>
              <strong style="font-size:13px">In-app text fields</strong>
              <p style="margin:3px 0 8px;color:var(--ad-muted);font-size:12px">Edit each label and its text directly. Existing structured settings are preserved.</p>
              <div id="androidContentRows" style="display:grid;gap:8px">
                ${androidContentEntries.map(([key, value]) => `
                  <div data-android-content-row style="display:grid;grid-template-columns:minmax(110px,1fr) minmax(160px,2fr) auto;gap:6px">
                    <input class="ad-input" name="androidContentKey" aria-label="Content field name" value="${ctx.esc(key)}" ${canWrite ? "" : "disabled"}>
                    <input class="ad-input" name="androidContentValue" aria-label="Content field text" value="${ctx.esc(value)}" ${canWrite ? "" : "disabled"}>
                    <button type="button" class="ad-btn is-sm" data-remove-content ${canWrite ? "" : "disabled"} aria-label="Remove content field">Remove</button>
                  </div>
                `).join("")}
              </div>
              ${canWrite ? `<button type="button" class="ad-btn is-sm" id="addAndroidContentRow" style="margin-top:8px">Add text field</button>` : ""}
              ${Object.keys(structuredAndroidContent).length ? `
                <details style="margin-top:10px">
                  <summary style="cursor:pointer;color:var(--ad-muted);font-size:12px">Preserved structured settings (${Object.keys(structuredAndroidContent).length})</summary>
                  <pre style="max-height:160px;overflow:auto;white-space:pre-wrap">${ctx.esc(JSON.stringify(structuredAndroidContent, null, 2))}</pre>
                </details>
              ` : ""}
            </div>
            ${canWrite ? `<button type="submit" class="ad-btn is-primary">Publish Android Remote Config</button>` : ""}
          </div>
        </div>
      </form>
    `;

    host.querySelector("#addAndroidContentRow")?.addEventListener("click", () => {
      const rows = host.querySelector("#androidContentRows");
      if (!rows) return;
      const row = document.createElement("div");
      row.dataset.androidContentRow = "";
      row.style.cssText = "display:grid;grid-template-columns:minmax(110px,1fr) minmax(160px,2fr) auto;gap:6px";
      row.innerHTML = `<input class="ad-input" name="androidContentKey" aria-label="Content field name" placeholder="Field name"><input class="ad-input" name="androidContentValue" aria-label="Content field text" placeholder="Text shown in app"><button type="button" class="ad-btn is-sm" data-remove-content aria-label="Remove content field">Remove</button>`;
      rows.append(row);
    });
    host.querySelector("#androidContentRows")?.addEventListener("click", (event) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      target.closest("[data-remove-content]")?.closest("[data-android-content-row]")?.remove();
    });

    host.querySelector("#amForm")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!canWrite) return;
      const fd = new FormData(e.target);
      const versionCode = Number(fd.get("latestVersionCode"));
      if (!Number.isSafeInteger(versionCode) || versionCode < 1) {
        ctx.toast("Version code must be a positive whole number.", "error");
        return;
      }
      const apkUrl = String(fd.get("apkUrl") || "").trim();
      if (apkUrl) {
        try {
          if (new URL(apkUrl).protocol !== "https:") throw new Error();
        } catch {
          ctx.toast("APK download URL must be a valid HTTPS address.", "error");
          return;
        }
      }

      const androidContent = { ...structuredAndroidContent };
      const keys = new Set();
      const rows = [...host.querySelectorAll("[data-android-content-row]")];
      for (const row of rows) {
        const key = String(row.querySelector('[name="androidContentKey"]')?.value || "").trim();
        const value = String(row.querySelector('[name="androidContentValue"]')?.value || "").trim();
        if (!key && !value) continue;
        if (!key || !value) {
          ctx.toast("Complete both the field name and text, or remove the empty row.", "error");
          return;
        }
        const normalizedKey = key.toLowerCase();
        if (keys.has(normalizedKey)) {
          ctx.toast(`The in-app text field “${key}” is listed more than once.`, "error");
          return;
        }
        keys.add(normalizedKey);
        androidContent[key] = value;
      }
      try {
        await ctx.api("/api/v1/admin/android", {
          method: "PUT",
          body: {
            config: {
              latestVersionName: fd.get("latestVersionName"),
              latestVersionCode: versionCode,
              apkUrl,
              updateMessage: fd.get("updateMessage"),
              forceUpdate: fd.get("forceUpdate") === "on",
              maintenanceMode: fd.get("maintenanceMode") === "on",
              maintenanceMessage: fd.get("maintenanceMessage"),
              welcomeTagline: fd.get("welcomeTagline"),
              bannerText: fd.get("bannerText"),
              featureFlags: {
                courses: fd.get("ff_courses") === "on",
                studio: fd.get("ff_studio") === "on",
                notes: fd.get("ff_notes") === "on",
                examCenter: fd.get("ff_examCenter") === "on",
                compiler: fd.get("ff_compiler") === "on",
              },
              androidContent,
            },
          },
        });
        ctx.toast("Android remote config published.");
        await ctx.navigate("android-manager");
      } catch (error) {
        ctx.toast(error instanceof Error ? error.message : "Android remote config could not be saved.", "error");
      }
    });
  });

  // ========================================================================
  // MODULE 15: MEDIA LIBRARY (R2 + VALIDATED STORAGE)
  // ========================================================================
  Admin.registerModule("media", async (host, ctx) => {
    const canWrite = ctx.hasPerm("media:edit");
    let mState = { folder: "all", search: "" };

    async function load() {
      const qs = new URLSearchParams({ folder: mState.folder, search: mState.search });
      const data = await ctx.api("/api/v1/admin/media?" + qs.toString());
      const assets = data.assets || [];

      host.innerHTML = `
        <div class="ad-card" style="margin-bottom:14px">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px">
            <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
              <input class="ad-input" id="medSearch" placeholder="Search assets…" value="${ctx.esc(mState.search)}" style="width:200px">
              <select class="ad-select" id="medFolder" style="width:auto">
                <option value="all" ${mState.folder === "all" ? "selected" : ""}>All Folders</option>
                <option value="general" ${mState.folder === "general" ? "selected" : ""}>General</option>
                <option value="diagrams" ${mState.folder === "diagrams" ? "selected" : ""}>Diagrams</option>
                <option value="banners" ${mState.folder === "banners" ? "selected" : ""}>Banners</option>
                <option value="notes" ${mState.folder === "notes" ? "selected" : ""}>Topic Notes</option>
              </select>
              <span class="ad-badge ${data.r2Bound ? "is-green" : "is-amber"}">${data.r2Bound ? "Cloudflare R2 Connected" : "D1 Fallback Storage (<=350KB)"}</span>
            </div>
            ${canWrite ? `
              <form id="medUpForm" style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
                <select class="ad-select" name="folder" style="width:auto"><option value="general">general</option><option value="diagrams">diagrams</option><option value="notes">notes</option><option value="banners">banners</option></select>
                <input class="ad-input" type="file" name="file" accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml" required style="max-width:230px">
                <button type="submit" class="ad-btn is-primary is-sm">Upload Image</button>
              </form>
            ` : ""}
          </div>
        </div>

        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:14px">
          ${assets.map((a) => `
            <div class="ad-card" style="padding:10px">
              <img src="${ctx.esc(a.public_url)}" alt="${ctx.esc(a.alt_text || a.filename)}" style="width:100%;height:130px;object-fit:cover;border-radius:10px;border:1px solid var(--ad-line);background:#f8fafc">
              <div style="margin-top:8px">
                <strong style="font-size:13px;display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${ctx.esc(a.filename)}</strong>
                <small style="color:var(--ad-muted)">${ctx.esc(a.folder)} · ${(a.size_bytes / 1024).toFixed(1)} KB · ${ctx.esc(a.storage_mode)}</small>
              </div>
              <div style="display:flex;gap:6px;margin-top:8px;flex-wrap:wrap">
                <button type="button" class="ad-btn is-sm" data-med-copy="${ctx.esc(a.public_url)}">Copy URL</button>
                ${canWrite ? `<button type="button" class="ad-btn is-sm is-danger" data-med-del="${ctx.esc(a.id)}">Delete</button>` : ""}
              </div>
            </div>
          `).join("") || `<div class="ad-card"><p style="color:var(--ad-muted)">No uploaded images yet. Supported safe formats: PNG, JPEG, WebP, GIF, sanitized SVG.</p></div>`}
        </div>
      `;

      host.querySelector("#medSearch")?.addEventListener("input", (e) => { mState.search = e.target.value; load(); });
      host.querySelector("#medFolder")?.addEventListener("change", (e) => { mState.folder = e.target.value; load(); });
      host.querySelector("#medUpForm")?.addEventListener("submit", async (e) => {
        e.preventDefault();
        const file = e.target.file.files?.[0];
        if (!file) return;
        const folder = e.target.folder.value;
        const b64 = await new Promise((res, rej) => {
          const r = new FileReader();
          r.onload = () => res(String(r.result || ""));
          r.onerror = rej;
          r.readAsDataURL(file);
        });
        await ctx.api("/api/v1/admin/media", {
          method: "POST",
          body: { filename: file.name, mimeType: file.type, folder, base64Data: b64 }
        });
        ctx.toast("Asset uploaded cleanly.");
        await load();
      });

      host.querySelectorAll("[data-med-copy]").forEach((b) => b.addEventListener("click", () => {
        navigator.clipboard?.writeText(b.dataset.medCopy).catch(() => {});
        ctx.toast("Copied image URL: " + b.dataset.medCopy);
      }));

      host.querySelectorAll("[data-med-del]").forEach((b) => b.addEventListener("click", async () => {
        if (!await ctx.confirmDialog({ title: "Delete Asset?", message: "Remove this media asset?", confirmLabel: "Delete", danger: true })) return;
        await ctx.api(`/api/v1/admin/media/${encodeURIComponent(b.dataset.medDel)}`, { method: "DELETE" });
        ctx.toast("Asset deleted.");
        await load();
      }));
    }

    await load();
  });

  // ========================================================================
  // MODULE 16: ANALYTICS & CSV REPORTS
  // ========================================================================
  Admin.registerModule("analytics", async (host, ctx) => {
    let days = 30;

    async function downloadCsv(type) {
      const apiClient = window.TraceLabAPI;
      const base = apiClient?.state?.baseUrl || "https://tracelab.jyothiradithya6675.workers.dev";
      const s = await apiClient?.getSession?.();
      const headers = {};
      if (s?.access_token) headers.authorization = "Bearer " + s.access_token;
      try { const p = sessionStorage.getItem("tracelab-admin-passcode-session"); if (p) headers["x-admin-passcode"] = p; } catch {}
      const res = await fetch(`${base}/api/v1/admin/analytics/export.csv?type=${type}`, { headers });
      const text = await res.text();
      const blob = new Blob([text], { type: "text/csv;charset=utf-8" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `tracelab-${type}.csv`;
      a.click();
    }

    async function load() {
      const d = await ctx.api(`/api/v1/admin/analytics?days=${days}`);
      host.innerHTML = `
        <div class="ad-card" style="padding:12px 14px;margin-bottom:14px;display:flex;justify-content:space-between;flex-wrap:wrap;gap:10px;align-items:center">
          <div style="display:flex;gap:8px;align-items:center">
            <strong>Reporting Window</strong>
            <select class="ad-select" id="anDaysSel" style="width:auto">
              ${[7, 14, 30, 90].map((v) => `<option value="${v}" ${days === v ? "selected" : ""}>Last ${v} Days</option>`).join("")}
            </select>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap">
            <button type="button" class="ad-btn is-sm" data-csv="users">↓ Export Users CSV</button>
            <button type="button" class="ad-btn is-sm" data-csv="attempts">↓ Quiz Attempts CSV</button>
            <button type="button" class="ad-btn is-sm" data-csv="audit">↓ Audit Logs CSV</button>
          </div>
        </div>

        <div class="ad-grid-2">
          <div class="ad-card">
            <h3>Registrations (${d.days}d)</h3>
            <div style="margin-top:10px">${renderMiniBars(d.registrationsSeries, "day", "count", "var(--ad-blue)")}</div>
          </div>
          <div class="ad-card">
            <h3>XP Distribution Across Students</h3>
            <div style="margin-top:10px">${renderMiniBars(d.xpDistribution, "bucket", "users", "var(--ad-green)")}</div>
          </div>
          <div class="ad-card">
            <h3>Topic Completions by Course</h3>
            <div style="margin-top:10px">${renderMiniBars(d.courseEngagement, "subjectCode", "completions", "var(--ad-accent)")}</div>
          </div>
          <div class="ad-card">
            <h3>Assessment Scores &amp; Daily Problem Stats</h3>
            <div style="font-size:13px;margin-bottom:10px">Daily Problem Submissions (${d.days}d): <strong>${d.dailyProblemStats?.count || 0}</strong> (${d.dailyProblemStats?.unique_users || 0} unique students)</div>
            <table class="ad-table">
              <thead><tr><th>Subject</th><th>Attempts</th><th>Avg Score %</th></tr></thead>
              <tbody>
                ${(d.assessmentStats || []).map((a) => `<tr><td>${ctx.esc(a.subject_code)}</td><td>${a.attempts}</td><td>${a.avg_pct ?? 0}%</td></tr>`).join("") || `<tr><td colspan="3" style="color:var(--ad-muted)">No quiz attempts in period.</td></tr>`}
              </tbody>
            </table>
          </div>
        </div>
      `;

      host.querySelector("#anDaysSel")?.addEventListener("change", (e) => { days = Number(e.target.value); load(); });
      host.querySelectorAll("[data-csv]").forEach((b) => b.addEventListener("click", () => downloadCsv(b.dataset.csv)));
    }

    await load();
  });

  // ========================================================================
  // MODULE 17: DATABASE & PLATFORM SETTINGS
  // ========================================================================
  Admin.registerModule("database-platform", async (host, ctx) => {
    const h = await ctx.api("/api/v1/admin/database/health");
    const tables = Object.entries(h.tables || {});

    host.innerHTML = `
      <div class="ad-kpi-grid" style="margin-bottom:14px">
        <div class="ad-kpi"><span class="ad-kpi-label">D1 Status</span><strong class="ad-kpi-val">${h.dbOk ? "Healthy" : "Error"}</strong><small class="ad-kpi-sub">${h.latencyMs}ms query latency</small></div>
        <div class="ad-kpi"><span class="ad-kpi-label">Tables Managed</span><strong class="ad-kpi-val">${tables.length}</strong></div>
        <div class="ad-kpi"><span class="ad-kpi-label">R2 Storage Binding</span><strong class="ad-kpi-val">${h.r2Bound ? "Bound" : "D1 Fallback"}</strong></div>
        <div class="ad-kpi"><span class="ad-kpi-label">Web Maintenance</span><strong class="ad-kpi-val">${h.maintenance?.web ? "ON" : "OFF"}</strong></div>
      </div>

      <div class="ad-grid-2">
        <div class="ad-card">
          <h3>D1 Table Row Inventory</h3>
          <div class="ad-table-wrap" style="margin-top:10px;max-height:360px;overflow:auto">
            <table class="ad-table">
              <thead><tr><th>Table Name</th><th>Row Count</th></tr></thead>
              <tbody>
                ${tables.map(([name, cnt]) => `<tr><td style="font-family:var(--ad-mono);font-size:12.5px">${ctx.esc(name)}</td><td><strong>${cnt}</strong></td></tr>`).join("")}
              </tbody>
            </table>
          </div>
        </div>

        <div class="ad-card">
          <h3>Backup Export, Restore &amp; Platform Controls</h3>
          <div style="display:flex;flex-direction:column;gap:12px;margin-top:10px">
            <div style="display:flex;gap:8px;flex-wrap:wrap">
              <button type="button" class="ad-btn is-primary" id="dbExportBtn">↓ Export Complete CMS Backup JSON</button>
              <button type="button" class="ad-btn" id="dbRunSchedBtn">▶ Run Due Scheduled Publications (${(h.scheduledPublications || []).length})</button>
            </div>
            <div class="ad-field">
              <label>Safe Backup Import (Paste exported JSON payload)</label>
              <textarea class="ad-textarea" id="dbImportJson" rows="6" style="font-family:var(--ad-mono);font-size:12px" placeholder='{"data":{"platform_settings":[...],"cms_pages":[...]}}'></textarea>
            </div>
            <button type="button" class="ad-btn is-danger" id="dbImportBtn">Validate &amp; Restore Backup</button>
          </div>
        </div>
      </div>
    `;


    host.insertAdjacentHTML("beforeend", '<div class="ad-grid-2" style="margin-top:14px"><div class="ad-card"><h3>Content Quality Checker</h3><p style="color:var(--ad-muted);font-size:12px">Scan published notes, question answers, image alt text, unsafe links and orphaned topic content.</p><button type="button" class="ad-btn" id="dbQualityScanBtn">Run Content Scan</button><div id="dbQualityResults" style="margin-top:10px"></div></div><div class="ad-card"><h3>Global Search</h3><form id="dbGlobalSearchForm" style="display:flex;gap:8px;margin-top:10px"><input class="ad-input" id="dbGlobalSearchInput" minlength="2" maxlength="80" placeholder="Search courses, students, topics, notes…" required><button type="submit" class="ad-btn is-primary">Search</button></form><div id="dbGlobalSearchResults" style="margin-top:10px"></div></div></div><div class="ad-card" style="margin-top:14px"><h3>Scheduled Content Publishing</h3><p style="color:var(--ad-muted);font-size:12px">Schedule a topic-note or CMS-page snapshot. Cloudflare Cron checks due publications every five minutes.</p><form id="dbScheduleForm" class="ad-grid-2" style="margin-top:10px"><div class="ad-field"><label>Resource Type</label><select class="ad-select" name="resourceType"><option value="topic_content">Topic note</option><option value="cms_page">CMS page</option></select></div><div class="ad-field"><label>Resource ID</label><input class="ad-input" name="resourceId" placeholder="CSE205::0-1 or page-slug" required></div><div class="ad-field"><label>Publish date and time (local)</label><input class="ad-input" type="datetime-local" name="scheduledFor" required></div><div class="ad-field"><label>Snapshot JSON</label><textarea class="ad-textarea" name="payload" rows="4" placeholder="{&quot;document&quot;:{&quot;title&quot;:&quot;Topic&quot;,&quot;blocks&quot;:[]}}" required></textarea></div><div><button type="submit" class="ad-btn is-primary">Schedule Publication</button></div></form><div id="dbScheduleQueue" style="margin-top:12px"></div></div>');

    const qualityButton = host.querySelector("#dbQualityScanBtn");
    qualityButton?.addEventListener("click", async () => {
      const target = host.querySelector("#dbQualityResults");
      target.textContent = "Scanning published content…";
      try {
        const r = await ctx.api("/api/v1/admin/content-quality");
        const issues = r.issues || [];
        target.innerHTML = "<strong>" + Number(r.issueCount || 0) + " issues · " + Number(r.scannedNotes || 0) + " notes scanned</strong>" +
          (issues.slice(0, 40).map((x) => '<div style="padding:8px 0;border-bottom:1px solid var(--ad-line);font-size:12px"><b>' + ctx.esc(x.severity) + " · " + ctx.esc(x.code) + "</b><br>" + ctx.esc(x.title || x.resourceId) + " — " + ctx.esc(x.message) + "</div>").join("") || '<p style="color:var(--ad-muted)">No issues detected.</p>');
      } catch (err) { target.textContent = "Scan failed: " + err.message; }
    });

    host.querySelector("#dbGlobalSearchForm")?.addEventListener("submit", async (event) => {
      event.preventDefault();
      const target = host.querySelector("#dbGlobalSearchResults");
      const query = host.querySelector("#dbGlobalSearchInput").value.trim();
      target.textContent = "Searching…";
      try {
        const r = await ctx.api("/api/v1/admin/global-search?q=" + encodeURIComponent(query));
        target.innerHTML = (r.results || []).map((x) => '<div style="padding:8px 0;border-bottom:1px solid var(--ad-line);font-size:12px"><b>' + ctx.esc(x.kind) + " · " + ctx.esc(x.title || x.id) + '</b><div style="color:var(--ad-muted)">' + ctx.esc(x.excerpt || x.subject_code || "") + "</div></div>").join("") || '<p style="color:var(--ad-muted)">No matching records.</p>';
      } catch (err) { target.textContent = "Search failed: " + err.message; }
    });

    const loadScheduledQueue = async () => {
      try {
        const result = await ctx.api("/api/v1/admin/scheduled");
        const items = result.items || [];
        host.querySelector("#dbScheduleQueue").innerHTML = items.length ?
          '<div class="ad-table-wrap"><table class="ad-table"><thead><tr><th>Target</th><th>Scheduled</th><th>Status</th><th>Attempts / Error</th></tr></thead><tbody>' +
          items.map((x) => '<tr><td>' + ctx.esc(x.resource_type + " · " + x.resource_id) + '</td><td>' + ctx.esc(x.scheduled_for) + '</td><td>' + ctx.esc(x.status) + '</td><td>' + Number(x.attempts || 0) + (x.last_error ? "<br>" + ctx.esc(x.last_error) : "") + "</td></tr>").join("") +
          "</tbody></table></div>" : '<p style="color:var(--ad-muted);font-size:12px">No scheduled publications.</p>';
      } catch (err) { host.querySelector("#dbScheduleQueue").textContent = "Queue unavailable: " + err.message; }
    };
    loadScheduledQueue();

    host.querySelector("#dbScheduleForm")?.addEventListener("submit", async (event) => {
      event.preventDefault();
      const fd = new FormData(event.currentTarget);
      try {
        const payload = JSON.parse(String(fd.get("payload") || ""));
        const scheduledFor = new Date(String(fd.get("scheduledFor"))).toISOString();
        await ctx.api("/api/v1/admin/scheduled", { method: "POST", body: {
          resourceType: fd.get("resourceType"), resourceId: fd.get("resourceId"),
          scheduledFor, payload
        }});
        ctx.toast("Publication scheduled.");
        event.currentTarget.reset();
        await loadScheduledQueue();
      } catch (err) { ctx.toast("Could not schedule publication: " + err.message, "error"); }
    });

    host.querySelector("#dbExportBtn")?.addEventListener("click", async () => {
      const dump = await ctx.api("/api/v1/admin/database/export");
      const blob = new Blob([JSON.stringify(dump, null, 2)], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `tracelab-cms-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      ctx.toast("Safe CMS backup downloaded (zero secrets included).");
    });

    host.querySelector("#dbRunSchedBtn")?.addEventListener("click", async () => {
      const r = await ctx.api("/api/v1/admin/scheduled/run", { method: "POST" });
      ctx.toast(`Processed ${r.processed} scheduled publications.`);
    });

    host.querySelector("#dbImportBtn")?.addEventListener("click", async () => {
      if (!await ctx.confirmDialog({ title: "Restore Backup?", message: "Upsert CMS pages, topic notes, and settings from this backup?", confirmLabel: "Restore Backup", danger: true })) return;
      try {
        const parsed = JSON.parse(host.querySelector("#dbImportJson").value);
        const res = await ctx.api("/api/v1/admin/database/import", { method: "POST", body: parsed });
        ctx.toast("Backup restored cleanly: " + JSON.stringify(res.restoredCounts));
      } catch (err) {
        ctx.toast("Import failed: " + err.message, "error");
      }
    });
  });
})();
