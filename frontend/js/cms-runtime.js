// TraceLab Student CMS Runtime · Loads published Curriculum & Rich Topic Notes cleanly
(() => {
  "use strict";

  const noteCache = new Map();
  const baseUrl = () => window.TraceLabAPI?.state?.baseUrl || "https://tracelab.jyothiradithya6675.workers.dev";
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  async function fetchJson(path) {
    try {
      const res = await fetch(baseUrl() + path, { headers: { accept: "application/json" } });
      if (!res.ok) return null;
      return await res.json();
    } catch {
      return null;
    }
  }

  function renderPublishedNoteDocument(doc) {
    const c = doc.complexity || {};
    const renderBlock = (b) => {
      if (b.type === "heading") {
        const tag = b.level === 3 ? "h4" : "h3";
        return `<${tag} class="tl-cms-h">${esc(b.text)}</${tag}>`;
      }
      if (b.type === "paragraph") {
        return `<p class="tl-cms-p">${esc(b.text)}</p>`;
      }
      if (b.type === "list") {
        const tag = b.ordered ? "ol" : "ul";
        return `<div class="tl-cms-blk">${b.title ? `<h4>${esc(b.title)}</h4>` : ""}<${tag} class="study-list">${(b.items || []).map((i) => `<li>${esc(i)}</li>`).join("")}</${tag}></div>`;
      }
      if (b.type === "code") {
        return `<div class="tl-cms-code-card">
          <div class="tl-cms-code-head"><span>${esc(b.title || "Reference Code")}</span><span>${esc(b.language || "")}</span></div>
          <pre class="tl-cms-pre"><code>${esc(b.code || "")}</code></pre>
        </div>`;
      }
      if (b.type === "table") {
        return `<div class="tl-cms-blk">${b.title ? `<h4>${esc(b.title)}</h4>` : ""}
          <div style="overflow-x:auto"><table class="tl-cms-table"><thead><tr>${(b.headers || []).map((h) => `<th>${esc(h)}</th>`).join("")}</tr></thead>
          <tbody>${(b.rows || []).map((r) => `<tr>${r.map((cell) => `<td>${esc(cell)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>
        </div>`;
      }
      if (b.type === "image" && b.url) {
        return `<figure class="tl-cms-fig"><img src="${esc(b.url)}" alt="${esc(b.alt || "")}" loading="lazy">${b.caption ? `<figcaption>${esc(b.caption)}</figcaption>` : ""}</figure>`;
      }
      if (b.type === "diagram") {
        return `<div class="tl-cms-diag"><strong>${esc(b.title || "Architecture / Diagram")}</strong><pre class="tl-cms-pre">${esc(b.syntax || "")}</pre></div>`;
      }
      if (b.type === "example") {
        return `<div class="tl-cms-ex"><strong>${esc(b.title || "Worked Example")}</strong>
          <div class="tl-cms-ex-io"><span><b>Input:</b> ${esc(b.input || "")}</span> <span><b>Output:</b> ${esc(b.output || "")}</span></div>
          ${b.explanation ? `<p>${esc(b.explanation)}</p>` : ""}
        </div>`;
      }
      if (b.type === "dry_run") {
        return `<div class="tl-cms-blk"><h4>${esc(b.title || "Step-by-Step Dry Run")}</h4><ol class="study-list">${(b.steps || []).map((s) => `<li>${esc(s)}</li>`).join("")}</ol></div>`;
      }
      if (b.type === "exam_tips") {
        return `<div class="tl-cms-tips"><strong>★ ${esc(b.title || "Exam Tips")}</strong><ul class="study-list">${(b.items || []).map((i) => `<li>${esc(i)}</li>`).join("")}</ul></div>`;
      }
      if (b.type === "important_questions") {
        return `<div class="tl-cms-blk"><h4>${esc(b.title || "Important Exam Questions")}</h4>
          ${(b.items || []).map((qa, qi) => `<details class="exam-q"><summary><span class="exam-tag">${esc(qa.marks || "5M")}</span> Q${qi + 1}. ${esc(qa.question)}</summary><p>${esc(qa.answer)}</p></details>`).join("")}
        </div>`;
      }
      return "";
    };

    const badges = [
      c.timeBest ? `<span class="pill">Best: ${esc(c.timeBest)}</span>` : "",
      c.timeAvg ? `<span class="pill">Avg: ${esc(c.timeAvg)}</span>` : "",
      c.timeWorst ? `<span class="pill">Worst: ${esc(c.timeWorst)}</span>` : "",
      c.space ? `<span class="pill">Space: ${esc(c.space)}</span>` : "",
    ].filter(Boolean).join("");

    return `
      <div class="card tl-cms-article">
        <div class="row" style="justify-content:space-between;align-items:flex-start;gap:12px">
          <div>
            ${doc.subtitle ? `<span class="pill" style="margin-bottom:8px;display:inline-block">${esc(doc.subtitle)}</span>` : ""}
            <h3 style="margin:4px 0 6px;font-size:21px">${esc(doc.title || "")}</h3>
          </div>
          <button type="button" class="pill" id="tlToggleBuiltInNotes" style="cursor:pointer">Classic Summary</button>
        </div>
        ${doc.introduction ? `<p class="explain" style="margin:8px 0 12px">${esc(doc.introduction)}</p>` : ""}
        ${badges ? `<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px">${badges}</div>` : ""}
        ${(doc.blocks || []).map(renderBlock).join("")}
        ${(doc.advantages || []).length || (doc.disadvantages || []).length ? `
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px;margin-top:14px">
            <div style="padding:12px;border-radius:10px;background:#ecfdf5;border:1px solid #bbf7d0"><strong style="color:#065f46">Advantages</strong><ul class="study-list">${(doc.advantages || []).map((a) => `<li>${esc(a)}</li>`).join("")}</ul></div>
            <div style="padding:12px;border-radius:10px;background:#fef2f2;border:1px solid #fecaca"><strong style="color:#991b1b">Disadvantages</strong><ul class="study-list">${(doc.disadvantages || []).map((d) => `<li>${esc(d)}</li>`).join("")}</ul></div>
          </div>
        ` : ""}
        ${(doc.applications || []).length ? `<div style="margin-top:12px"><strong>Applications:</strong> ${esc(doc.applications.join(" · "))}</div>` : ""}
        ${(doc.relatedTopics || []).length ? `<div style="margin-top:8px;font-size:13px;color:#475569"><strong>Related Topics:</strong> ${esc(doc.relatedTopics.join(", "))}</div>` : ""}
        ${doc.summary ? `<div class="explain" style="margin-top:14px"><strong>Summary:</strong> ${esc(doc.summary)}</div>` : ""}
      </div>
    `;
  }

  function injectStyles() {
    if (document.getElementById("tlCmsRuntimeCss")) return;
    const style = document.createElement("style");
    style.id = "tlCmsRuntimeCss";
    style.textContent = `
      .tl-cms-article h4{margin:12px 0 6px;font-size:15.5px;color:#0f172a}
      .tl-cms-h{margin:16px 0 6px;font-size:17px;color:#0f172a}
      .tl-cms-p{margin:6px 0 10px;line-height:1.7;color:#1e293b}
      .tl-cms-blk{margin:12px 0}
      .tl-cms-code-card{margin:12px 0;border:1px solid #e2e8f0;border-radius:10px;overflow:hidden;background:#f8fafc}
      .tl-cms-code-head{display:flex;justify-content:space-between;padding:7px 12px;background:#f1f5f9;font:700 12px ui-monospace,monospace;color:#334155}
      .tl-cms-pre{margin:0;padding:12px;overflow-x:auto;font:500 13px/1.55 ui-monospace,monospace;color:#0f172a;background:#f8fafc}
      .tl-cms-table{width:100%;border-collapse:collapse;font-size:13.5px}
      .tl-cms-table th,.tl-cms-table td{padding:8px 10px;border:1px solid #e2e8f0;text-align:left}
      .tl-cms-table th{background:#f8fafc;font-weight:700}
      .tl-cms-fig img{max-width:100%;border-radius:10px;border:1px solid #e2e8f0}
      .tl-cms-fig figcaption{font-size:12.5px;color:#64748b;margin-top:4px}
      .tl-cms-diag{padding:12px;border:1px solid #e2e8f0;border-radius:10px;background:#f8fafc;margin:10px 0}
      .tl-cms-ex{padding:12px 14px;border-left:4px solid #2563eb;background:#eff6ff;border-radius:8px;margin:10px 0}
      .tl-cms-ex-io{display:flex;gap:14px;flex-wrap:wrap;font:500 12.5px ui-monospace,monospace;margin:6px 0}
      .tl-cms-tips{padding:12px 14px;border:1px solid #fde68a;background:#fffbeb;border-radius:10px;margin:12px 0}
    `;
    document.head.appendChild(style);
  }

  function hookLearnRenderer() {
    if (typeof window.learn !== "function" || window.learn.__tlCmsHooked) return;
    const baseLearn = window.learn;
    const wrapped = function (host) {
      baseLearn.call(this, host);
      const code = typeof activeSubjectCode !== "undefined" ? activeSubjectCode : "CSE205";
      const topicObj = typeof cur !== "undefined" ? cur : null;
      if (!host || !topicObj || typeof topicObj.i === "undefined" || typeof topicObj.j === "undefined") return;
      const key = `${code}::${topicObj.i}-${topicObj.j}`;
      const renderIfPublished = (payload) => {
        if (!payload?.published || !payload?.content) return;
        const curKey = (typeof activeSubjectCode !== "undefined" ? activeSubjectCode : "CSE205") + "::" + cur?.i + "-" + cur?.j;
        if (curKey !== key || (typeof tab !== "undefined" && tab !== "Learn")) return;
        const classicHtml = host.innerHTML;
        host.innerHTML = renderPublishedNoteDocument(payload.content);
        const toggleBtn = host.querySelector("#tlToggleBuiltInNotes");
        if (toggleBtn) {
          let showingClassic = false;
          toggleBtn.addEventListener("click", () => {
            showingClassic = !showingClassic;
            if (showingClassic) {
              host.innerHTML = `<div style="margin-bottom:10px"><button type="button" class="pill" id="tlBackToCmsNotes" style="cursor:pointer">← View Published Study Notes</button></div>` + classicHtml;
              host.querySelector("#tlBackToCmsNotes")?.addEventListener("click", () => renderIfPublished(payload));
            } else {
              renderIfPublished(payload);
            }
          });
        }
      };

      if (noteCache.has(key)) {
        const cached = noteCache.get(key);
        if (Date.now() - cached.ts < 30000) {
          renderIfPublished(cached.data);
          return;
        }
      }
      fetchJson(`/api/v1/topics/${encodeURIComponent(code)}/${encodeURIComponent(`${topicObj.i}-${topicObj.j}`)}/content`).then((data) => {
        if (!data) return;
        noteCache.set(key, { ts: Date.now(), data });
        renderIfPublished(data);
      });
    };
    wrapped.__tlCmsHooked = true;
    window.learn = wrapped;
  }

  function applyDesignTokens(ds) {
    if (!ds || typeof ds !== "object") return;
    let el = document.getElementById("tlCmsDesignStyle");
    if (!el) {
      el = document.createElement("style");
      el.id = "tlCmsDesignStyle";
      document.head.appendChild(el);
    }
    el.textContent = `:root {
      ${ds.primaryColor ? `--accent:${ds.primaryColor};--tl-primary:${ds.primaryColor};` : ""}
      ${ds.accentColor ? `--tl-accent:${ds.accentColor};` : ""}
      ${ds.fontFamily ? `--tl-font:"${ds.fontFamily}", sans-serif;` : ""}
      ${ds.borderRadiusPx !== undefined ? `--tl-radius:${Number(ds.borderRadiusPx)}px;` : ""}
      ${ds.baseFontSizePx ? `--tl-base-size:${Number(ds.baseFontSizePx)}px;` : ""}
    }`;
  }

  function applyDashboardSettings(cfg) {
    if (!cfg || typeof cfg !== "object") return;
    window.__tracelabDashboardSettings = cfg;
    const nav = cfg.navigation || {};
    const labelMap = {
      homeBtn: nav.overviewLabel,
      notesBtn: nav.notesLabel,
      examCenterBtn: nav.examLabel,
      compilerSwitch: nav.compilerLabel,
      railDailyBtn: nav.dailyLabel,
      railInterviewBtn: nav.interviewLabel,
      railVaultBtn: nav.vaultLabel,
      labs: nav.labsLabel
    };
    Object.entries(labelMap).forEach(([id, txt]) => {
      if (!txt) return;
      const el = document.getElementById(id);
      if (el && el.childElementCount === 0) el.textContent = txt;
    });

    const vis = cfg.cardVisibility || {};
    if (vis.dailyProblem === false && vis.dailyGem === false) {
      const b = document.getElementById("railDailyBtn");
      if (b) b.hidden = true;
    }
    if (vis.announcements === false) {
      const gb = document.getElementById("tlGlobalBanner");
      if (gb) gb.hidden = true;
    }
  }

  function renderPublishedCustomSections(pages = []) {
    const slug = /browse\.html/i.test(location.pathname) ? "browse-semesters" : "home-dashboard";
    const page = pages.find((p) => p.slug === slug);
    if (!page || !Array.isArray(page.sections)) return;
    const customSecs = page.sections.filter((s) => !["sec_home_hero", "sec_home_callout", "sec_browse_hero"].includes(s.id));
    if (!customSecs.length) return;
    const target = document.getElementById("tlCourseHome") || document.querySelector("main");
    if (!target) return;
    let slot = document.getElementById("tlCmsCustomSections");
    if (!slot) {
      slot = document.createElement("div");
      slot.id = "tlCmsCustomSections";
      target.appendChild(slot);
    }
    slot.innerHTML = customSecs.map((sec) => {
      const p = sec.props || {};
      const cols = p.layout?.desktopCols || 2;
      return `<section style="margin:18px 0;padding:20px;border-radius:16px;border:1px solid #e2e8f0;background:${esc(p.background || "#ffffff")}">
        ${p.subheading ? `<div style="font:800 11px monospace;color:#2563eb;text-transform:uppercase">${esc(p.subheading)}</div>` : ""}
        <h3 style="margin:4px 0 8px;font-size:20px">${esc(p.heading || sec.title)}</h3>
        ${p.body ? `<p style="margin:0 0 12px;color:#475569">${esc(p.body)}</p>` : ""}
        ${(p.cards || []).length ? `<div style="display:grid;grid-template-columns:repeat(${cols},minmax(0,1fr));gap:12px;margin-bottom:12px">${p.cards.map((c) => `<div style="padding:12px;border:1px solid #e2e8f0;border-radius:12px;background:#f8fafc"><strong>${esc(c.icon || "")} ${esc(c.title || "")}</strong><div style="font-size:13px;color:#64748b;margin-top:4px">${esc(c.desc || "")}</div></div>`).join("")}</div>` : ""}
        ${p.ctaLabel ? `<a class="tl-start-btn" href="${esc(p.ctaHref || "#")}" style="display:inline-flex;text-decoration:none">${esc(p.ctaLabel)}</a>` : ""}
      </section>`;
    }).join("");
  }

  async function loadCmsPagesAndDesign() {
    const data = await fetchJson("/api/v1/cms/pages");
    if (!data) return null;
    window.__tracelabCmsPages = data;
    applyDesignTokens(data.designSystem);
    applyDashboardSettings(data.dashboardSettings);
    renderPublishedCustomSections(data.pages || []);
    window.dispatchEvent(new CustomEvent("tracelab:cms-pages", { detail: data }));
    return data;
  }

  async function loadCmsCurriculum() {
    const data = await fetchJson("/api/v1/cms/curriculum");
    if (!data || !Array.isArray(data.courses) || !data.courses.length) return null;
    window.__tracelabCmsCurriculum = data;
    window.dispatchEvent(new CustomEvent("tracelab:cms-curriculum", { detail: data }));
    return data;
  }

  async function loadPhase4Runtime() {
    const [examSets, compCfg, ivQs] = await Promise.all([
      fetchJson("/api/v1/exam-sets"),
      fetchJson("/api/v1/compiler-ai/config"),
      fetchJson("/api/v1/interview-questions"),
    ]);
    if (examSets?.examSets) window.__tracelabExamSets = examSets.examSets;
    if (compCfg) window.__tracelabCompilerConfig = compCfg;
    if (ivQs?.questions) window.__tracelabInterviewBank = ivQs.questions;
    window.dispatchEvent(new CustomEvent("tracelab:cms-learning-ready", { detail: { examSets: examSets?.examSets || [], compCfg, ivQs: ivQs?.questions || [] } }));
  }

  window.TraceLabCMS = {
    loadCmsCurriculum,
    loadCmsPagesAndDesign,
    loadPhase4Runtime,
    renderPublishedNoteDocument,
  };

  async function checkAndShowAdminLink() {
    const btn = document.getElementById("adminPortalBtn");
    if (!btn || !window.TraceLabAPI) return;
    try {
      const s = window.TraceLabAPI.getSession
        ? await window.TraceLabAPI.getSession()
        : (await window.TraceLabAPI.getSupabase?.()?.auth.getSession())?.data?.session;
      if (!s?.access_token) { btn.hidden = true; return; }
      const me = await (window.TraceLabAPI.getProfile ? window.TraceLabAPI.getProfile() : window.TraceLabAPI.syncMe?.());
      const isAdmin = !!(me && me.role && me.role !== "student");
      btn.hidden = !isAdmin;
      if (isAdmin && window.TraceLabAndroid?.isStandaloneApp?.()) {
        btn.href = new URL("/admin.html", baseUrl()).href;
        btn.target = "_blank";
        btn.rel = "noopener";
      }
    } catch {
      btn.hidden = true;
    }
  }

  window.addEventListener("DOMContentLoaded", () => {
    injectStyles();
    hookLearnRenderer();
    loadCmsCurriculum();
    loadCmsPagesAndDesign();
    loadPhase4Runtime();
    checkAndShowAdminLink();
  });
})();
