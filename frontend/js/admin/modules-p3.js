// TraceLab Super Admin Studio · Phase 3: Page Builder, Dashboard Settings & Design System Manager
(() => {
  "use strict";
  const Admin = window.TraceLabAdmin;
  if (!Admin) return;

  function calcContrast(hexA, hexB) {
    const parse = (h) => {
      const m = String(h || "").trim().match(/^#([0-9a-f]{6})$/i);
      if (!m) return null;
      const n = parseInt(m[1], 16);
      return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    };
    const lum = (rgb) => {
      const c = rgb.map((v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4); });
      return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
    };
    const a = parse(hexA), b = parse(hexB);
    if (!a || !b) return 0;
    const l1 = lum(a), l2 = lum(b);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  }

  // ========================================================================
  // MODULE 02: COMPLETE WEBSITE PAGE BUILDER
  // ========================================================================
  Admin.registerModule("page-builder", async (host, ctx) => {
    const canWrite = ctx.hasPerm("pages:edit");
    const pb = {
      pages: [],
      slug: "home-dashboard",
      detail: null,
      selectedSecId: null,
      device: "desktop", // desktop | tablet | mobile
      mode: "edit", // edit | preview
    };

    function renderSectionPreviewCard(sec, device) {
      if (!sec.isVisible) return "";
      const p = sec.props || {};
      const l = p.layout || {};
      if (device === "desktop" && l.showDesktop === false) return "";
      if (device === "tablet" && l.showTablet === false) return "";
      if (device === "mobile" && l.showMobile === false) return "";
      const cols = device === "mobile" ? (l.mobileCols || 1) : device === "tablet" ? (l.tabletCols || 2) : (l.desktopCols || 2);
      return `
        <div style="background:${ctx.esc(p.background || "#ffffff")};border:1px solid #e2e8f0;border-radius:14px;padding:18px;margin-bottom:12px;color:#0f172a">
          ${p.subheading ? `<div style="font:800 10.5px var(--ad-mono);color:#2563eb;letter-spacing:.08em;text-transform:uppercase">${ctx.esc(p.subheading)}</div>` : ""}
          <h3 style="margin:4px 0 6px;font-size:${device === "mobile" ? "17px" : "20px"};font-weight:800">${ctx.esc(p.heading || sec.title)}</h3>
          ${p.body ? `<p style="margin:0 0 12px;font-size:13.5px;color:#475569;line-height:1.6">${ctx.esc(p.body)}</p>` : ""}
          ${(p.cards || []).length ? `
            <div style="display:grid;grid-template-columns:repeat(${cols},minmax(0,1fr));gap:10px;margin-bottom:12px">
              ${p.cards.map((c) => `
                <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:10px">
                  <div style="font-size:16px">${ctx.esc(c.icon || "◆")}</div>
                  <strong style="font-size:13.5px;display:block;margin-top:4px">${ctx.esc(c.title || "")}</strong>
                  <div style="font-size:12px;color:#64748b;margin-top:2px">${ctx.esc(c.desc || "")}</div>
                </div>
              `).join("")}
            </div>
          ` : ""}
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            ${p.ctaLabel ? `<span style="display:inline-flex;padding:7px 14px;border-radius:999px;background:#2563eb;color:#fff;font:700 12.5px var(--ad-font)">${ctx.esc(p.ctaLabel)}</span>` : ""}
            ${p.secondaryLabel ? `<span style="display:inline-flex;padding:7px 14px;border-radius:999px;border:1px solid #cbd5e1;color:#0f172a;font:700 12.5px var(--ad-font)">${ctx.esc(p.secondaryLabel)}</span>` : ""}
          </div>
        </div>
      `;
    }

    async function load() {
      const list = await ctx.api("/api/v1/admin/pages");
      pb.pages = list.pages || [];
      if (!pb.pages.some((p) => p.slug === pb.slug) && pb.pages.length) pb.slug = pb.pages[0].slug;
      pb.detail = await ctx.api(`/api/v1/admin/pages/${encodeURIComponent(pb.slug)}`);
      const secs = pb.detail.sections || [];
      if (!secs.some((s) => s.id === pb.selectedSecId)) pb.selectedSecId = secs[0]?.id || null;
      render();
    }

    function render() {
      const pg = pb.detail.page;
      const secs = pb.detail.sections || [];
      const curSec = secs.find((s) => s.id === pb.selectedSecId) || null;
      const previewW = pb.device === "mobile" ? "390px" : pb.device === "tablet" ? "768px" : "100%";

      host.innerHTML = `
        <div class="ad-card" style="padding:12px 14px;margin-bottom:14px">
          <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between">
            <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center">
              <select class="ad-select" id="pbPageSel" style="min-width:220px">
                ${pb.pages.map((p) => `<option value="${ctx.esc(p.slug)}" ${p.slug === pb.slug ? "selected" : ""}>${ctx.esc(p.title)} (/${ctx.esc(p.slug)})</option>`).join("")}
              </select>
              <span class="ad-badge ${pg.status === "published" ? "is-green" : "is-amber"}">${ctx.esc(pg.status)}</span>
              ${canWrite ? `<button type="button" class="ad-btn is-sm" id="pbNewPageBtn">+ New Page</button>` : ""}
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">
              <div style="display:inline-flex;border:1px solid var(--ad-line);border-radius:8px;overflow:hidden">
                ${["desktop", "tablet", "mobile"].map((d) => `<button type="button" class="ad-btn is-sm" data-pb-dev="${d}" style="border:0;border-radius:0;${pb.device === d ? "background:var(--ad-accent-soft);color:var(--ad-accent)" : ""}">${d === "desktop" ? "🖥 Desktop" : d === "tablet" ? "📱 Tablet" : "📲 Mobile"}</button>`).join("")}
              </div>
              <button type="button" class="ad-btn is-sm" id="pbRevsBtn">Revisions (${pb.detail.revisions?.length || 0})</button>
              ${canWrite ? `<button type="button" class="ad-btn is-primary is-sm" id="pbPublishBtn">Publish Page Live</button>` : ""}
            </div>
          </div>
        </div>

        <div id="pbGrid" style="display:grid;grid-template-columns:minmax(260px,310px) minmax(0,1fr);gap:14px;align-items:start">
          <div style="display:flex;flex-direction:column;gap:12px">
            <div class="ad-card" style="padding:12px">
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
                <strong style="font-size:13px">PAGE SECTIONS (${secs.length})</strong>
                ${canWrite ? `<button type="button" class="ad-btn is-primary is-sm" id="pbAddSecBtn">+ Add</button>` : ""}
              </div>
              <div style="display:flex;flex-direction:column;gap:6px">
                ${secs.map((s, idx) => `
                  <div draggable="${canWrite ? "true" : "false"}" data-pb-drag="${ctx.esc(s.id)}" data-pb-pick="${ctx.esc(s.id)}"
                    style="padding:9px 10px;border:1px solid ${curSec?.id === s.id ? "var(--ad-accent)" : "var(--ad-line)"};border-radius:10px;background:${curSec?.id === s.id ? "var(--ad-accent-soft)" : "var(--ad-surface-2)"};cursor:pointer">
                    <div style="display:flex;justify-content:space-between;align-items:center;gap:6px">
                      <span style="font:700 12.5px var(--ad-font)">⋮⋮ ${ctx.esc(s.title)}</span>
                      <span class="ad-badge ${s.isVisible ? "is-green" : "is-gray"}">${s.isVisible ? "visible" : "hidden"}</span>
                    </div>
                    <div style="display:flex;gap:4px;margin-top:6px" onclick="event.stopPropagation()">
                      ${canWrite ? `
                        <button type="button" class="ad-btn is-sm" data-sec-mv="${ctx.esc(s.id)}" data-dir="-1" ${idx === 0 ? "disabled" : ""}>↑</button>
                        <button type="button" class="ad-btn is-sm" data-sec-mv="${ctx.esc(s.id)}" data-dir="1" ${idx === secs.length - 1 ? "disabled" : ""}>↓</button>
                        <button type="button" class="ad-btn is-sm" data-sec-dup="${ctx.esc(s.id)}">Dup</button>
                        <button type="button" class="ad-btn is-sm is-danger" data-sec-del="${ctx.esc(s.id)}">×</button>
                      ` : ""}
                    </div>
                  </div>
                `).join("") || `<p style="font-size:13px;color:var(--ad-muted)">No sections yet.</p>`}
              </div>
            </div>

            ${curSec ? renderPropertiesPanel(curSec) : ""}
          </div>

          <div class="ad-card">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
              <div>
                <strong>Live Responsive Preview (${pb.device.toUpperCase()})</strong>
                <small style="display:block;color:var(--ad-muted)">Draft changes stay isolated until you click Publish Page Live.</small>
              </div>
              <a class="ad-btn is-sm" href="${pb.slug === "browse-semesters" ? "browse.html" : "index.html?home=1"}" target="_blank" rel="noopener">Open Live Page ↗</a>
            </div>
            <div style="background:#f1f5f9;border:1px solid var(--ad-line);border-radius:14px;padding:16px;overflow-x:auto">
              <div style="width:${previewW};max-width:100%;margin:0 auto;transition:width .2s ease">
                ${secs.map((s) => renderSectionPreviewCard(s, pb.device)).join("") || `<div style="padding:30px;text-align:center;color:#64748b">No visible sections for this viewport.</div>`}
              </div>
            </div>
          </div>
        </div>
      `;

      if (window.innerWidth < 960) {
        const g = document.getElementById("pbGrid");
        if (g) g.style.gridTemplateColumns = "1fr";
      }

      bindEvents(secs, curSec);
    }

    function renderPropertiesPanel(sec) {
      const p = sec.props || {};
      const l = p.layout || {};
      return `
        <div class="ad-card" style="padding:12px">
          <h4 style="margin:0 0 10px">Section Properties</h4>
          <form id="pbPropsForm" style="display:flex;flex-direction:column;gap:8px">
            <div class="ad-field"><label>Section Admin Title</label><input class="ad-input" name="title" value="${ctx.esc(sec.title)}" ${canWrite ? "" : "disabled"}></div>
            <div class="ad-grid-2" style="gap:8px">
              <div class="ad-field"><label>Type</label>
                <select class="ad-select" name="sectionType" ${canWrite ? "" : "disabled"}>
                  ${["hero", "banner", "cards", "announcement", "cta"].map((t) => `<option value="${t}" ${sec.sectionType === t ? "selected" : ""}>${t}</option>`).join("")}
                </select>
              </div>
              <div class="ad-field"><label>Visibility</label>
                <select class="ad-select" name="isVisible" ${canWrite ? "" : "disabled"}>
                  <option value="1" ${sec.isVisible ? "selected" : ""}>Visible</option>
                  <option value="0" ${!sec.isVisible ? "selected" : ""}>Hidden</option>
                </select>
              </div>
            </div>
            <div class="ad-field"><label>Badge / Subheading</label><input class="ad-input" name="subheading" value="${ctx.esc(p.subheading || "")}" ${canWrite ? "" : "disabled"}></div>
            <div class="ad-field"><label>Heading</label><input class="ad-input" name="heading" value="${ctx.esc(p.heading || "")}" ${canWrite ? "" : "disabled"}></div>
            <div class="ad-field"><label>Paragraph Copy</label><textarea class="ad-textarea" name="body" rows="3" ${canWrite ? "" : "disabled"}>${ctx.esc(p.body || "")}</textarea></div>
            <div class="ad-grid-2" style="gap:8px">
              <div class="ad-field"><label>Primary Button Label</label><input class="ad-input" name="ctaLabel" value="${ctx.esc(p.ctaLabel || "")}" ${canWrite ? "" : "disabled"}></div>
              <div class="ad-field"><label>Primary Destination</label><input class="ad-input" name="ctaHref" value="${ctx.esc(p.ctaHref || "")}" ${canWrite ? "" : "disabled"}></div>
            </div>
            <div class="ad-grid-2" style="gap:8px">
              <div class="ad-field"><label>Secondary Button</label><input class="ad-input" name="secondaryLabel" value="${ctx.esc(p.secondaryLabel || "")}" ${canWrite ? "" : "disabled"}></div>
              <div class="ad-field"><label>Background CSS</label><input class="ad-input" name="background" value="${ctx.esc(p.background || "#ffffff")}" ${canWrite ? "" : "disabled"}></div>
            </div>
            <div class="ad-field">
              <label>Cards (one per line: Icon | Title | Description | Href)</label>
              <textarea class="ad-textarea" name="cardsLines" rows="3" ${canWrite ? "" : "disabled"}>${ctx.esc((p.cards || []).map((c) => `${c.icon || "◆"} | ${c.title || ""} | ${c.desc || ""} | ${c.href || "#"}`).join("\n"))}</textarea>
            </div>
            <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px">
              <div class="ad-field"><label>Desk Cols</label><input class="ad-input" type="number" min="1" max="4" name="desktopCols" value="${Number(l.desktopCols || 2)}" ${canWrite ? "" : "disabled"}></div>
              <div class="ad-field"><label>Tab Cols</label><input class="ad-input" type="number" min="1" max="3" name="tabletCols" value="${Number(l.tabletCols || 2)}" ${canWrite ? "" : "disabled"}></div>
              <div class="ad-field"><label>Mob Cols</label><input class="ad-input" type="number" min="1" max="2" name="mobileCols" value="${Number(l.mobileCols || 1)}" ${canWrite ? "" : "disabled"}></div>
            </div>
            <div style="display:flex;gap:10px;flex-wrap:wrap;font-size:12px">
              <label><input type="checkbox" name="showDesktop" ${l.showDesktop !== false ? "checked" : ""} ${canWrite ? "" : "disabled"}> Desktop</label>
              <label><input type="checkbox" name="showTablet" ${l.showTablet !== false ? "checked" : ""} ${canWrite ? "" : "disabled"}> Tablet</label>
              <label><input type="checkbox" name="showMobile" ${l.showMobile !== false ? "checked" : ""} ${canWrite ? "" : "disabled"}> Mobile</label>
            </div>
            ${canWrite ? `<button type="submit" class="ad-btn is-primary is-sm" style="margin-top:4px">Save Section Draft</button>` : ""}
          </form>
        </div>
      `;
    }

    function bindEvents(secs, curSec) {
      host.querySelector("#pbPageSel")?.addEventListener("change", (e) => { pb.slug = e.target.value; load(); });
      host.querySelectorAll("[data-pb-dev]").forEach((b) => b.addEventListener("click", () => { pb.device = b.dataset.pbDev; render(); }));
      host.querySelectorAll("[data-pb-pick]").forEach((el) => el.addEventListener("click", () => { pb.selectedSecId = el.dataset.pbPick; render(); }));

      let dragId = null;
      host.querySelectorAll("[data-pb-drag]").forEach((el) => {
        el.addEventListener("dragstart", () => { dragId = el.dataset.pbDrag; });
        el.addEventListener("dragover", (e) => e.preventDefault());
        el.addEventListener("drop", async (e) => {
          e.preventDefault();
          const targetId = el.dataset.pbDrag;
          if (!dragId || dragId === targetId) return;
          const ids = secs.map((s) => s.id);
          const i = ids.indexOf(dragId), j = ids.indexOf(targetId);
          if (i < 0 || j < 0) return;
          const [moved] = ids.splice(i, 1);
          ids.splice(j, 0, moved);
          dragId = null;
          await ctx.api(`/api/v1/admin/pages/${encodeURIComponent(pb.slug)}/reorder`, { method: "POST", body: { orderedIds: ids } });
          ctx.toast("Sections reordered (Draft).");
          await load();
        });
      });

      host.querySelectorAll("[data-sec-mv]").forEach((b) => b.addEventListener("click", async () => {
        const ids = secs.map((s) => s.id);
        const i = ids.indexOf(b.dataset.secMv), j = i + Number(b.dataset.dir);
        if (i < 0 || j < 0 || j >= ids.length) return;
        [ids[i], ids[j]] = [ids[j], ids[i]];
        await ctx.api(`/api/v1/admin/pages/${encodeURIComponent(pb.slug)}/reorder`, { method: "POST", body: { orderedIds: ids } });
        ctx.toast("Section order updated.");
        await load();
      }));

      host.querySelectorAll("[data-sec-dup]").forEach((b) => b.addEventListener("click", async () => {
        const r = await ctx.api(`/api/v1/admin/pages/${encodeURIComponent(pb.slug)}/sections/${encodeURIComponent(b.dataset.secDup)}/duplicate`, { method: "POST" });
        pb.selectedSecId = r.id;
        ctx.toast("Section duplicated into draft.");
        await load();
      }));

      host.querySelectorAll("[data-sec-del]").forEach((b) => b.addEventListener("click", async () => {
        const ok = await ctx.confirmDialog({ title: "Delete Section?", message: "Remove this section from the page draft?", confirmLabel: "Delete", danger: true });
        if (!ok) return;
        await ctx.api(`/api/v1/admin/pages/${encodeURIComponent(pb.slug)}/sections/${encodeURIComponent(b.dataset.secDel)}`, { method: "DELETE" });
        ctx.toast("Section deleted.");
        await load();
      }));

      host.querySelector("#pbAddSecBtn")?.addEventListener("click", () => {
        ctx.openModal(`
          <h3>Add Section to ${ctx.esc(pb.slug)}</h3>
          <form id="pbAddSecForm" style="display:flex;flex-direction:column;gap:10px;margin-top:12px">
            <div class="ad-field"><label>Section Title</label><input class="ad-input" name="title" placeholder="Feature Spotlight" required></div>
            <div class="ad-field"><label>Section Type</label>
              <select class="ad-select" name="sectionType"><option value="banner">Announcement / Banner</option><option value="cards">Feature Cards Grid</option><option value="hero">Hero Block</option><option value="cta">Call to Action</option></select>
            </div>
            <div style="display:flex;justify-content:flex-end;gap:8px"><button type="button" class="ad-btn" id="mCancel">Cancel</button><button type="submit" class="ad-btn is-primary">Add Section</button></div>
          </form>
        `, (box, close) => {
          box.querySelector("#mCancel").onclick = close;
          box.querySelector("#pbAddSecForm").onsubmit = async (e) => {
            e.preventDefault();
            const fd = new FormData(e.target);
            const r = await ctx.api(`/api/v1/admin/pages/${encodeURIComponent(pb.slug)}/sections`, { method: "POST", body: { title: fd.get("title"), sectionType: fd.get("sectionType") } });
            pb.selectedSecId = r.id;
            close();
            ctx.toast("Section added to draft.");
            await load();
          };
        });
      });

      host.querySelector("#pbNewPageBtn")?.addEventListener("click", () => {
        ctx.openModal(`
          <h3>Create Custom Website Page</h3>
          <form id="pbNewPgForm" style="display:flex;flex-direction:column;gap:10px;margin-top:12px">
            <div class="ad-field"><label>Page Title</label><input class="ad-input" name="title" placeholder="Placement Bootcamp" required></div>
            <div class="ad-field"><label>URL Slug</label><input class="ad-input" name="slug" placeholder="placement-bootcamp" required></div>
            <div class="ad-field"><label>Description</label><textarea class="ad-textarea" name="description" rows="2"></textarea></div>
            <div style="display:flex;justify-content:flex-end;gap:8px"><button type="button" class="ad-btn" id="mCancel">Cancel</button><button type="submit" class="ad-btn is-primary">Create Page</button></div>
          </form>
        `, (box, close) => {
          box.querySelector("#mCancel").onclick = close;
          box.querySelector("#pbNewPgForm").onsubmit = async (e) => {
            e.preventDefault();
            const fd = new FormData(e.target);
            const r = await ctx.api("/api/v1/admin/pages", { method: "POST", body: { title: fd.get("title"), slug: fd.get("slug"), description: fd.get("description") } });
            pb.slug = r.slug;
            close();
            ctx.toast("Custom page draft created.");
            await load();
          };
        });
      });

      host.querySelector("#pbPropsForm")?.addEventListener("submit", async (e) => {
        e.preventDefault();
        if (!curSec) return;
        const fd = new FormData(e.target);
        const cards = String(fd.get("cardsLines") || "").split("\n").filter((l) => l.trim()).map((l) => {
          const [icon, title, desc, href] = l.split("|").map((s) => s.trim());
          return { icon: icon || "◆", title: title || "", desc: desc || "", href: href || "#" };
        });
        await ctx.api(`/api/v1/admin/pages/${encodeURIComponent(pb.slug)}/sections/${encodeURIComponent(curSec.id)}`, {
          method: "PATCH",
          body: {
            title: fd.get("title"),
            sectionType: fd.get("sectionType"),
            isVisible: fd.get("isVisible") === "1",
            props: {
              subheading: fd.get("subheading"),
              heading: fd.get("heading"),
              body: fd.get("body"),
              ctaLabel: fd.get("ctaLabel"),
              ctaHref: fd.get("ctaHref"),
              secondaryLabel: fd.get("secondaryLabel"),
              background: fd.get("background"),
              cards,
              layout: {
                desktopCols: Number(fd.get("desktopCols") || 2),
                tabletCols: Number(fd.get("tabletCols") || 2),
                mobileCols: Number(fd.get("mobileCols") || 1),
                showDesktop: fd.get("showDesktop") === "on",
                showTablet: fd.get("showTablet") === "on",
                showMobile: fd.get("showMobile") === "on",
              }
            }
          }
        });
        ctx.toast("Section saved in draft.");
        await load();
      });

      host.querySelector("#pbPublishBtn")?.addEventListener("click", async () => {
        await ctx.api(`/api/v1/admin/pages/${encodeURIComponent(pb.slug)}/publish`, { method: "POST", body: {} });
        ctx.toast("Page sections published live!");
        await load();
      });

      host.querySelector("#pbRevsBtn")?.addEventListener("click", () => {
        const revs = pb.detail?.revisions || [];
        ctx.openModal(`
          <h3>Revision History · /${ctx.esc(pb.slug)}</h3>
          <div style="margin-top:12px;max-height:340px;overflow:auto">
            ${revs.map((r) => `
              <div style="display:flex;justify-content:space-between;align-items:center;padding:8px 0;border-bottom:1px solid var(--ad-line)">
                <div><strong>v${r.version_num} · ${ctx.esc(r.status)}</strong><div style="font-size:12px;color:var(--ad-muted)">${ctx.esc(r.summary || "")} · ${ctx.esc(r.author_email || "")}</div></div>
                ${ctx.hasPerm("revisions:restore") ? `<button type="button" class="ad-btn is-sm" data-pb-restore="${ctx.esc(r.id)}">Restore</button>` : ""}
              </div>
            `).join("") || `<p style="color:var(--ad-muted)">No revisions published yet.</p>`}
          </div>
          <div style="display:flex;justify-content:flex-end;margin-top:12px"><button class="ad-btn is-sm" id="mClose">Close</button></div>
        `, (box, close) => {
          box.querySelector("#mClose").onclick = close;
          box.querySelectorAll("[data-pb-restore]").forEach((b) => b.addEventListener("click", async () => {
            await ctx.api(`/api/v1/admin/revisions/${encodeURIComponent(b.dataset.pbRestore)}/restore`, { method: "POST" });
            close();
            ctx.toast("Revision restored and published.");
            await load();
          }));
        });
      });
    }

    await load();
  });

  // ========================================================================
  // MODULE 03: DASHBOARD SETTINGS
  // ========================================================================
  Admin.registerModule("dashboard-settings", async (host, ctx) => {
    const canWrite = ctx.hasPerm("dashboard:edit");
    const [resp, websiteSettings] = await Promise.all([
      ctx.api("/api/v1/admin/dashboard-settings"),
      ctx.api("/api/v1/settings?target=website"),
    ]);
    const cfg = JSON.parse(JSON.stringify(resp.draft));
    const websiteConfig = websiteSettings.websiteConfig || {};

    host.innerHTML = `
      <section class="ad-card" style="margin-bottom:14px;border-color:${websiteConfig.maintenanceMode ? "var(--ad-red)" : "var(--ad-line)"}">
        <div class="ad-card-head">
          <div>
            <h3 style="margin:0">Website Maintenance Mode</h3>
            <p style="margin:5px 0 0;font-size:12px;color:var(--ad-muted)">Show a maintenance screen to website visitors. Android maintenance is managed separately in Android App Manager.</p>
          </div>
          <span class="ad-badge ${websiteConfig.maintenanceMode ? "is-red" : "is-green"}">${websiteConfig.maintenanceMode ? "Website offline" : "Website live"}</span>
        </div>
        <form id="websiteMaintenanceForm" style="display:grid;gap:10px">
          <label style="display:flex;align-items:center;gap:8px;padding:8px;border:1px solid var(--ad-line);border-radius:8px;font-size:13px">
            <input type="checkbox" name="websiteMaintenanceMode" ${websiteConfig.maintenanceMode ? "checked" : ""} ${canWrite ? "" : "disabled"}>
            Enable website maintenance mode
          </label>
          <div class="ad-field">
            <label for="websiteMaintenanceMessage">Visitor message</label>
            <textarea class="ad-textarea" id="websiteMaintenanceMessage" name="websiteMaintenanceMessage" rows="2" ${canWrite ? "" : "disabled"}>${ctx.esc(websiteConfig.maintenanceMessage || "")}</textarea>
          </div>
          ${canWrite ? `<div><button type="submit" class="ad-btn is-primary is-sm">Save Website Maintenance</button></div>` : ""}
        </form>
      </section>
      <form id="dsForm" style="display:flex;flex-direction:column;gap:14px">
        <div class="ad-card" style="padding:12px 14px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">
          <div>
            <strong>Dashboard &amp; Learning Defaults</strong>
            <span class="ad-badge ${resp.hasUnpublishedChanges ? "is-amber" : "is-green"}" style="margin-left:8px">${resp.hasUnpublishedChanges ? "Unpublished Draft" : "Live Published"}</span>
          </div>
          ${canWrite ? `
            <div style="display:flex;gap:8px">
              <button type="button" class="ad-btn is-sm" id="dsSaveDraftBtn">Save Draft</button>
              <button type="submit" class="ad-btn is-primary is-sm">Publish Dashboard Config</button>
            </div>
          ` : ""}
        </div>

        <div class="ad-grid-2">
          <div class="ad-card">
            <h3 style="margin-bottom:10px">Main Dashboard Hero &amp; Order</h3>
            <div style="display:flex;flex-direction:column;gap:8px">
              <div class="ad-field"><label>Hero Badge</label><input class="ad-input" name="heroBadge" value="${ctx.esc(cfg.heroBadge || "")}" ${canWrite ? "" : "disabled"}></div>
              <div class="ad-field"><label>Main Heading</label><input class="ad-input" name="mainHeading" value="${ctx.esc(cfg.mainHeading || "")}" ${canWrite ? "" : "disabled"}></div>
              <div class="ad-field"><label>Welcome Message</label><input class="ad-input" name="welcomeMessage" value="${ctx.esc(cfg.welcomeMessage || "")}" ${canWrite ? "" : "disabled"}></div>
              <div class="ad-field"><label>Hero Description</label><textarea class="ad-textarea" name="heroDescription" rows="2" ${canWrite ? "" : "disabled"}>${ctx.esc(cfg.heroDescription || "")}</textarea></div>
              <div class="ad-field"><label>Section Order (comma separated)</label><input class="ad-input" name="sectionOrder" value="${ctx.esc((cfg.sectionOrder || []).join(", "))}" ${canWrite ? "" : "disabled"}></div>
              <div class="ad-field"><label>Course Card CTA Label</label><input class="ad-input" name="ctaLabel" value="${ctx.esc(cfg.courseCard?.ctaLabel || "Open →")}" ${canWrite ? "" : "disabled"}></div>
            </div>
          </div>

          <div class="ad-card">
            <h3 style="margin-bottom:10px">Card Visibility Flags</h3>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;font-size:13.5px">
              ${Object.entries({
                progressCards: "Progress Cards",
                xpCards: "XP Reward Cards",
                streakCards: "Streak Cards",
                recentlyStudied: "Recently Studied",
                bookmarkedTopics: "Bookmarked Topics",
                dailyProblem: "Daily Problem Section",
                dailyGem: "Daily Gem Section",
                announcements: "Global Announcements",
                focusClock: "Analog + Digital Timer",
                roadmap: "Unit Syllabus Roadmap"
              }).map(([k, lbl]) => `
                <label style="display:flex;align-items:center;gap:7px;padding:6px 8px;border:1px solid var(--ad-line);border-radius:8px;background:var(--ad-surface-2)">
                  <input type="checkbox" name="vis_${k}" ${cfg.cardVisibility?.[k] !== false ? "checked" : ""} ${canWrite ? "" : "disabled"}> ${ctx.esc(lbl)}
                </label>
              `).join("")}
            </div>
          </div>

          <div class="ad-card">
            <h3 style="margin-bottom:10px">Website Feature Availability</h3>
            <p style="margin:0 0 8px;color:var(--ad-muted);font-size:12px">Turn learner-facing sections on or off. This affects the website only; Android has separate controls below.</p>
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:8px;font-size:13px">
              ${Object.entries({
                notes: "Study Notes",
                exams: "Exam Center",
                compiler: "Compiler & AI",
                labs: "Visualizer & Labs",
                daily: "Daily Learning",
                interview: "Interview Prep",
                vault: "Prompt Vault",
              }).map(([key, label]) => `
                <label style="display:flex;align-items:center;gap:7px;padding:7px 8px;border:1px solid var(--ad-line);border-radius:8px;background:var(--ad-surface-2)">
                  <input type="checkbox" name="ff_${key}" ${cfg.featureFlags?.[key] !== false ? "checked" : ""} ${canWrite ? "" : "disabled"}>
                  ${ctx.esc(label)}
                </label>
              `).join("")}
            </div>
          </div>

          <div class="ad-card">
            <h3 style="margin-bottom:10px">Navigation &amp; Labels</h3>
            <div class="ad-grid-2" style="gap:8px">
              ${[
                ["overviewLabel", "Overview Tab"],
                ["notesLabel", "Study Notes Label"],
                ["examLabel", "Exam Center Label"],
                ["compilerLabel", "Compiler + AI Label"],
                ["dailyLabel", "Daily & Gems Label"],
                ["interviewLabel", "Interview Prep Label"],
                ["vaultLabel", "Prompt Vault Label"],
                ["labsLabel", "Lab Practicals Button"],
              ].map(([k, lbl]) => `<div class="ad-field"><label>${lbl}</label><input class="ad-input" name="nav_${k}" value="${ctx.esc(cfg.navigation?.[k] || "")}" ${canWrite ? "" : "disabled"}></div>`).join("")}
            </div>
          </div>

          <div class="ad-card">
            <h3 style="margin-bottom:10px">Learning Experience Defaults</h3>
            <div class="ad-grid-2" style="gap:8px">
              <div class="ad-field"><label>Default Semester</label>
                <select class="ad-select" name="defaultSemester" ${canWrite ? "" : "disabled"}>
                  ${["all", "sem-1", "sem-2", "sem-3"].map((s) => `<option value="${s}" ${cfg.learningExperience?.defaultSemester === s ? "selected" : ""}>${s}</option>`).join("")}
                </select>
              </div>
              <div class="ad-field"><label>Default Course</label>
                <select class="ad-select" name="defaultCourse" ${canWrite ? "" : "disabled"}>
                  ${["CSE205", "CSE202", "CSE310", "CSE326", "INT108", "INT306", "CSE101"].map((c) => `<option ${cfg.learningExperience?.defaultCourse === c ? "selected" : ""}>${c}</option>`).join("")}
                </select>
              </div>
              <div class="ad-field"><label>Default Topic Tab</label>
                <select class="ad-select" name="defaultTopicTab" ${canWrite ? "" : "disabled"}>
                  ${["Learn", "Visualize", "Code", "Complexity", "Practice"].map((t) => `<option ${cfg.learningExperience?.defaultTopicTab === t ? "selected" : ""}>${t}</option>`).join("")}
                </select>
              </div>
              <div class="ad-field"><label>Focus Presets (mins, comma)</label><input class="ad-input" name="focusTimerPresets" value="${ctx.esc((cfg.learningExperience?.focusTimerPresets || [25, 45, 15]).join(", "))}" ${canWrite ? "" : "disabled"}></div>
              <div class="ad-field"><label>Visualizer Speeds (comma)</label><input class="ad-input" name="visualizerSpeeds" value="${ctx.esc((cfg.learningExperience?.visualizerSpeeds || [0.5, 1, 1.5, 2]).join(", "))}" ${canWrite ? "" : "disabled"}></div>
              <div class="ad-field"><label>Default Speed</label><input class="ad-input" type="number" step="0.25" name="defaultVisualizerSpeed" value="${Number(cfg.learningExperience?.defaultVisualizerSpeed || 1)}" ${canWrite ? "" : "disabled"}></div>
            </div>
            <div style="display:flex;gap:12px;flex-wrap:wrap;margin-top:10px;font-size:13px">
              <label><input type="checkbox" name="enableCompletionToggle" ${cfg.learningExperience?.enableCompletionToggle !== false ? "checked" : ""} ${canWrite ? "" : "disabled"}> Allow Topic Completion</label>
              <label><input type="checkbox" name="enableBookmarks" ${cfg.learningExperience?.enableBookmarks !== false ? "checked" : ""} ${canWrite ? "" : "disabled"}> Enable Bookmarks</label>
              <label><input type="checkbox" name="enableCloudProgress" ${cfg.learningExperience?.enableCloudProgress !== false ? "checked" : ""} ${canWrite ? "" : "disabled"}> Sync Progress to D1</label>
            </div>
          </div>
        </div>
      </form>
    `;

    host.querySelector("#websiteMaintenanceForm")?.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (!canWrite) return;
      const formData = new FormData(event.currentTarget);
      try {
        await ctx.api("/api/v1/admin/settings", {
          method: "PUT",
          body: {
            websiteConfig: {
              ...websiteConfig,
              maintenanceMode: formData.get("websiteMaintenanceMode") === "on",
              maintenanceMessage: String(formData.get("websiteMaintenanceMessage") || "").trim(),
            },
          },
        });
        ctx.toast(formData.get("websiteMaintenanceMode") === "on" ? "Website maintenance mode enabled." : "Website maintenance mode disabled.");
        await ctx.navigate("dashboard-settings");
      } catch (error) {
        ctx.toast(error instanceof Error ? error.message : "Website maintenance settings could not be saved.", "error");
      }
    });

    function readFormPayload() {
      const fd = new FormData(host.querySelector("#dsForm"));
      const visKeys = ["progressCards", "xpCards", "streakCards", "recentlyStudied", "bookmarkedTopics", "dailyProblem", "dailyGem", "announcements", "focusClock", "roadmap"];
      const cardVisibility = {};
      visKeys.forEach((k) => { cardVisibility[k] = fd.get("vis_" + k) === "on"; });
      const readPositiveNumbers = (fieldName, label) => {
        const rawValue = fd.get(fieldName);
        const parts = typeof rawValue === "string" ? rawValue.split(",").map((value) => value.trim()) : [];
        const values = parts.map(Number);
        if (!values.length || parts.some((value) => !value) || values.some((value) => !Number.isFinite(value) || value <= 0)) {
          throw new Error(`${label} must be a comma-separated list of positive numbers.`);
        }
        return values;
      };
      const focusTimerPresets = readPositiveNumbers("focusTimerPresets", "Focus presets");
      const visualizerSpeeds = readPositiveNumbers("visualizerSpeeds", "Visualizer speeds");
      const rawDefaultSpeed = fd.get("defaultVisualizerSpeed");
      const defaultVisualizerSpeed =
        typeof rawDefaultSpeed === "string" && rawDefaultSpeed.trim()
          ? Number(rawDefaultSpeed)
          : Number.NaN;
      if (!Number.isFinite(defaultVisualizerSpeed) || !visualizerSpeeds.includes(defaultVisualizerSpeed)) {
        throw new Error("Default visualizer speed must be included in the visualizer speed presets.");
      }
      return {
        mainHeading: String(fd.get("mainHeading") || "").trim(),
        welcomeMessage: String(fd.get("welcomeMessage") || "").trim(),
        heroBadge: String(fd.get("heroBadge") || "").trim(),
        heroDescription: String(fd.get("heroDescription") || "").trim(),
        sectionOrder: String(fd.get("sectionOrder") || "").split(",").map((s) => s.trim()).filter(Boolean),
        cardVisibility,
        featureFlags: {
          notes: fd.get("ff_notes") === "on",
          exams: fd.get("ff_exams") === "on",
          compiler: fd.get("ff_compiler") === "on",
          labs: fd.get("ff_labs") === "on",
          daily: fd.get("ff_daily") === "on",
          interview: fd.get("ff_interview") === "on",
          vault: fd.get("ff_vault") === "on",
        },
        courseCard: { showProgress: true, showUnitCount: true, ctaLabel: String(fd.get("ctaLabel") || "Open →") },
        navigation: {
          ...cfg.navigation,
          overviewLabel: fd.get("nav_overviewLabel"),
          notesLabel: fd.get("nav_notesLabel"),
          examLabel: fd.get("nav_examLabel"),
          compilerLabel: fd.get("nav_compilerLabel"),
          dailyLabel: fd.get("nav_dailyLabel"),
          interviewLabel: fd.get("nav_interviewLabel"),
          vaultLabel: fd.get("nav_vaultLabel"),
          labsLabel: fd.get("nav_labsLabel"),
        },
        learningExperience: {
          defaultSemester: fd.get("defaultSemester"),
          defaultCourse: fd.get("defaultCourse"),
          defaultTopicTab: fd.get("defaultTopicTab"),
          enableCompletionToggle: fd.get("enableCompletionToggle") === "on",
          enableBookmarks: fd.get("enableBookmarks") === "on",
          enableCloudProgress: fd.get("enableCloudProgress") === "on",
          focusTimerPresets,
          visualizerSpeeds,
          defaultVisualizerSpeed,
        }
      };
    }

    host.querySelector("#dsSaveDraftBtn")?.addEventListener("click", async () => {
      try {
        await ctx.api("/api/v1/admin/dashboard-settings/draft", { method: "PUT", body: { settings: readFormPayload() } });
        ctx.toast("Dashboard settings draft saved.");
      } catch (error) {
        ctx.toast(error instanceof Error ? error.message : "Dashboard settings draft could not be saved.", "error");
      }
    });

    host.querySelector("#dsForm")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      try {
        await ctx.api("/api/v1/admin/dashboard-settings/publish", { method: "POST", body: { settings: readFormPayload() } });
        ctx.toast("Dashboard settings published live!");
      } catch (error) {
        ctx.toast(error instanceof Error ? error.message : "Dashboard settings could not be published.", "error");
      }
    });
  });

  // ========================================================================
  // MODULE 13: DESIGN SYSTEM MANAGER
  // ========================================================================
  Admin.registerModule("design-system", async (host, ctx) => {
    const canWrite = ctx.hasPerm("design:edit");
    const resp = await ctx.api("/api/v1/admin/design-system");
    const tk = JSON.parse(JSON.stringify(resp.draft));

    function updateLivePreview() {
      const bgRatio = calcContrast(tk.textColor, tk.backgroundColor);
      const surfRatio = calcContrast(tk.textColor, tk.surfaceColor);
      const ok = bgRatio >= 4.5 && surfRatio >= 4.5;
      const badge = host.querySelector("#dsContrastBadge");
      if (badge) {
        badge.className = "ad-badge " + (ok ? "is-green" : "is-red");
        badge.textContent = `Contrast BG ${bgRatio.toFixed(2)}:1 · Surface ${surfRatio.toFixed(2)}:1 (${ok ? "WCAG AA PASS" : "TOO LOW < 4.5:1"})`;
      }
      const box = host.querySelector("#dsmPreviewBox");
      if (box) {
        box.style.background = tk.backgroundColor;
        box.style.color = tk.textColor;
        box.style.fontFamily = `"${tk.fontFamily}", sans-serif`;
        box.style.fontSize = `${tk.baseFontSizePx}px`;
        const card = box.querySelector(".dsm-pcard");
        if (card) {
          card.style.background = tk.surfaceColor;
          card.style.borderRadius = `${tk.borderRadiusPx}px`;
          card.style.boxShadow = tk.shadowLevel === "none" ? "none" : tk.shadowLevel === "strong" ? "0 12px 32px rgba(15,23,42,.12)" : "0 4px 16px rgba(15,23,42,.06)";
        }
        const btn = box.querySelector(".dsm-pbtn");
        if (btn) {
          btn.style.background = tk.primaryColor;
          btn.style.borderRadius = tk.buttonStyle === "pill" ? "999px" : tk.buttonStyle === "square" ? "4px" : "10px";
        }
        const tag = box.querySelector(".dsm-ptag");
        if (tag) {
          tag.style.color = tk.accentColor;
        }
      }
    }

    host.innerHTML = `
      <form id="dsmForm" style="display:flex;flex-direction:column;gap:14px">
        <div class="ad-card" style="padding:12px 14px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
            <strong>Global Design Tokens</strong>
            <span class="ad-badge is-green" id="dsContrastBadge">—</span>
          </div>
          ${canWrite ? `
            <div style="display:flex;gap:8px">
              <button type="button" class="ad-btn is-sm" id="dsmSaveDraftBtn">Save Draft</button>
              <button type="submit" class="ad-btn is-primary is-sm">Publish Theme Live</button>
            </div>
          ` : ""}
        </div>

        <div class="ad-grid-2">
          <div class="ad-card">
            <h3 style="margin-bottom:10px">Colors &amp; Typography</h3>
            <div class="ad-grid-2" style="gap:10px">
              ${[
                ["primaryColor", "Primary Color"],
                ["secondaryColor", "Secondary Color"],
                ["accentColor", "Accent Color"],
                ["backgroundColor", "Page Background"],
                ["surfaceColor", "Card Surface"],
                ["textColor", "Primary Ink Text"],
              ].map(([k, lbl]) => `
                <div class="ad-field"><label>${lbl}</label>
                  <div style="display:flex;gap:6px"><input type="color" data-dsm-k="${k}" value="${ctx.esc(tk[k])}" style="width:44px;height:36px;border:1px solid var(--ad-line);border-radius:8px" ${canWrite ? "" : "disabled"}><input class="ad-input" data-dsm-txt="${k}" value="${ctx.esc(tk[k])}" ${canWrite ? "" : "disabled"}></div>
                </div>
              `).join("")}
            </div>
            <div class="ad-grid-2" style="gap:10px;margin-top:12px">
              <div class="ad-field"><label>UI Font Family</label>
                <select class="ad-select" data-dsm-s="fontFamily" ${canWrite ? "" : "disabled"}>
                  ${["Plus Jakarta Sans", "Inter", "DM Sans", "System UI"].map((f) => `<option ${tk.fontFamily === f ? "selected" : ""}>${f}</option>`).join("")}
                </select>
              </div>
              <div class="ad-field"><label>Base Font Size (px)</label><input class="ad-input" type="number" min="12" max="22" data-dsm-s="baseFontSizePx" value="${Number(tk.baseFontSizePx || 15)}" ${canWrite ? "" : "disabled"}></div>
              <div class="ad-field"><label>Border Radius (px)</label><input class="ad-input" type="number" min="0" max="32" data-dsm-s="borderRadiusPx" value="${Number(tk.borderRadiusPx ?? 14)}" ${canWrite ? "" : "disabled"}></div>
              <div class="ad-field"><label>Shadow Strength</label>
                <select class="ad-select" data-dsm-s="shadowLevel" ${canWrite ? "" : "disabled"}>
                  ${["none", "soft", "strong"].map((s) => `<option ${tk.shadowLevel === s ? "selected" : ""}>${s}</option>`).join("")}
                </select>
              </div>
              <div class="ad-field"><label>Card Style</label>
                <select class="ad-select" data-dsm-s="cardStyle" ${canWrite ? "" : "disabled"}>
                  ${["elevated", "bordered", "glass"].map((s) => `<option ${tk.cardStyle === s ? "selected" : ""}>${s}</option>`).join("")}
                </select>
              </div>
              <div class="ad-field"><label>Button Style</label>
                <select class="ad-select" data-dsm-s="buttonStyle" ${canWrite ? "" : "disabled"}>
                  ${["pill", "rounded", "square"].map((s) => `<option ${tk.buttonStyle === s ? "selected" : ""}>${s}</option>`).join("")}
                </select>
              </div>
            </div>
          </div>

          <div class="ad-card">
            <h3 style="margin-bottom:10px">Live Student UI Component Preview</h3>
            <div id="dsmPreviewBox" style="padding:24px;border-radius:14px;border:1px solid var(--ad-line)">
              <div class="dsm-pcard" style="padding:20px;border:1px solid rgba(15,23,42,.08)">
                <span class="dsm-ptag" style="font:800 11px var(--ad-mono);letter-spacing:.08em;text-transform:uppercase">CSE205 · ALGORITHMS</span>
                <h3 style="margin:6px 0 8px">Binary Search Tree Insertion</h3>
                <p style="margin:0 0 14px;opacity:.82;line-height:1.6">Interactive visual memory trace with step-by-step recursion and amortized time bounds.</p>
                <button type="button" class="dsm-pbtn" style="padding:9px 18px;border:0;color:#fff;font-weight:700;cursor:pointer">Start Learning →</button>
              </div>
            </div>
          </div>
        </div>
      </form>
    `;

    host.querySelectorAll("[data-dsm-k]").forEach((inp) => inp.addEventListener("input", (e) => {
      const k = e.target.dataset.dsmK;
      tk[k] = e.target.value;
      const txt = host.querySelector(`[data-dsm-txt="${k}"]`);
      if (txt) txt.value = tk[k];
      updateLivePreview();
    }));
    host.querySelectorAll("[data-dsm-txt]").forEach((inp) => inp.addEventListener("input", (e) => {
      const k = e.target.dataset.dsmTxt;
      tk[k] = e.target.value;
      const col = host.querySelector(`[data-dsm-k="${k}"]`);
      if (col && /^#[0-9a-f]{6}$/i.test(tk[k])) col.value = tk[k];
      updateLivePreview();
    }));
    host.querySelectorAll("[data-dsm-s]").forEach((inp) => inp.addEventListener("input", (e) => {
      const k = e.target.dataset.dsmS;
      tk[k] = inp.type === "number" ? Number(e.target.value) : e.target.value;
      updateLivePreview();
    }));

    host.querySelector("#dsmSaveDraftBtn")?.addEventListener("click", async () => {
      try {
        await ctx.api("/api/v1/admin/design-system/draft", { method: "PUT", body: { tokens: tk } });
        ctx.toast("Design tokens draft saved.");
      } catch (err) {
        ctx.toast(err.message, "error");
      }
    });

    host.querySelector("#dsmForm")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      try {
        await ctx.api("/api/v1/admin/design-system/publish", { method: "POST", body: { tokens: tk } });
        ctx.toast("Design System published live!");
      } catch (err) {
        ctx.toast(err.message, "error");
      }
    });

    updateLivePreview();
  });
})();
