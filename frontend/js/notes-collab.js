(() => {
 "use strict";

 function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
 }

 function buildElaboration(code, unitTitle, topicName) {
  const n = topicName.toLowerCase();
  let trap = "Trace edge cases carefully: empty input, single element, duplicates, and boundary indices.";
  let dryRun = `Write down initial state variables before step 1 of ${topicName}, then record each state transition row by row.`;
  let application = `Used frequently in technical interviews and system labs across ${code}.`;

  if (code === "CSE205") {
   if (n.includes("sort")) {
    trap = "Distinguish stability, in-place extra memory O(1) vs O(n), and worst-case vs average-case pivot behavior.";
    dryRun = "Take [5, 1, 4, 2, 8] and hand-trace comparisons & swaps at each outer pass.";
    application = "Database query ordering, TimSort hybrids, and K-th order statistics.";
   } else if (n.includes("tree") || n.includes("avl") || n.includes("bst") || n.includes("heap")) {
    trap = "Always check null children before dereferencing `.left` / `.right`, and distinguish height vs depth conventions.";
    dryRun = "Insert keys 10, 20, 30, 15 step by step and verify invariants (BST property / Balance Factor / Heap property).";
    application = "B-Tree database indices, priority schedulers, and expression ASTs.";
   } else if (n.includes("graph") || n.includes("dijkstra") || n.includes("bfs") || n.includes("dfs")) {
    trap = "Watch for disconnected vertices, self-loops, cycles (visited set timing!), and negative edges.";
    dryRun = "Track Queue/Stack + visited[] + parent[] from source vertex 0.";
    application = "GPS routing, network packet paths, dependency resolution, and cycle detection.";
   }
  } else if (code === "CSE202" || code === "CSE310") {
   trap = "Watch constructor/destructor call order in inheritance, virtual dispatch vs slicing, and checked vs runtime exceptions.";
   dryRun = "Diagram base pointer/reference -> derived object vtable lookup before reading output.";
   application = "Plugin architectures, enterprise service interfaces, and resource-safe RAII classes.";
  } else if (code === "INT306") {
   trap = "Separate pre-aggregation row filters (WHERE) from post-GROUP BY filters (HAVING), and test BCNF dependencies.";
   dryRun = "Start from unnormalized table -> list Candidate Keys -> decompose cleanly without lossless-join loss.";
   application = "OLTP backend schemas, ACID banking ledgers, and indexed analytics queries.";
  } else if (code === "CSE101" || code === "INT108") {
   trap = code === "CSE101" ? "Never dereference uninitialized/dangling pointers or forget null terminator '\\0' in char strings." : "Avoid mutable default arguments in `def`, and remember slicing creates shallow copies.";
   dryRun = "Draw Stack Frame boxes showing local variables and exact memory addresses/references.";
   application = "Embedded memory buffers, automation scripts, and fast algorithmic prototyping.";
  } else if (code === "CSE326") {
   trap = "Match async Promise chains with the Microtask Queue and keep semantic HTML / responsive grid fallbacks intact.";
   dryRun = "Trace Call Stack -> Web APIs -> Microtask Queue -> Render paint frame.";
   application = "Modern Single-Page Apps, accessible interfaces, and REST/Fetch frontends.";
  }

  return {
   dryRun,
   trap,
   application,
   unitClean: unitTitle.replace(/^Unit\s+[IVX]+\s*·\s*/i, ""),
  };
 }

 async function mountNotesSection(detail) {
  if (!detail || detail.tab !== "Learn") return;
  if (window.__tracelabWebsiteConfig?.featureFlags?.collabNotes === false) return;
  const content = document.getElementById("content");
  if (!content) return;

  const existing = document.getElementById("tlCollabWrap");
  if (existing) existing.remove();

  const { code, unitIndex, topicIndex, unitTitle, topicName } = detail;
  const topicKey = `${unitIndex}-${topicIndex}`;
  const elab = buildElaboration(code, unitTitle || "", topicName || "");

  const wrap = document.createElement("section");
  wrap.id = "tlCollabWrap";
  wrap.className = "tl-collab-wrap";
  wrap.innerHTML =
   `<div class="tl-elab-card">` +
   `<div class="row" style="justify-content:space-between"><span class="pill">✦ DEEP ELABORATION · ${esc(code)}</span><small class="muted">${esc(elab.unitClean)}</small></div>` +
   `<h3 style="margin:10px 0 4px">Concept Elaboration &amp; Exam Walkthrough</h3>` +
   `<div class="tl-elab-grid">` +
   `<div class="tl-elab-box"><b>✍ Hand-Trace Strategy</b><p style="margin:0;font-size:13px">${esc(elab.dryRun)}</p></div>` +
   `<div class="tl-elab-box"><b>⚠ Common Exam Trap</b><p style="margin:0;font-size:13px">${esc(elab.trap)}</p></div>` +
   `<div class="tl-elab-box"><b>⚡ Real-World Usage</b><p style="margin:0;font-size:13px">${esc(elab.application)}</p></div>` +
   `</div></div>` +
   `<div class="tl-collab-panel" id="tlCollabPanel">` +
   `<div class="row" style="justify-content:space-between">` +
   `<div><span class="tl-section-kicker">COMMUNITY ELABORATIONS</span><h3 style="margin:4px 0 0">Collaborative Student Notes</h3></div>` +
   `<button type="button" id="tlToggleNoteForm" class="primary" style="font-size:12px">+ Contribute Note (+10 XP)</button>` +
   `</div>` +
   `<form id="tlAddNoteForm" class="tl-admin-form" style="margin-top:12px" hidden>` +
   `<label>Note Headline<input id="tlNoteTitle" maxlength="140" required placeholder="e.g. Quick trick to remember ${esc(topicName)}"></label>` +
   `<label>Detailed Explanation / Code Snippet<textarea id="tlNoteContent" rows="4" maxlength="4000" required placeholder="Share clear intuition, dry-run table, or exam shortcut…"></textarea></label>` +
   `<div class="row"><button type="submit" class="primary">Publish Note</button><button type="button" id="tlCancelNoteBtn">Cancel</button></div>` +
   `</form>` +
   `<div id="tlNoteFeedback" class="muted" style="font-size:12px;margin-top:8px"></div>` +
   `<div id="tlCollabList" class="tl-collab-list"><span class="muted" style="font-size:12.5px">Loading collaborative notes…</span></div>` +
   `</div>`;

  content.appendChild(wrap);

  const listEl = document.getElementById("tlCollabList");
  const fbEl = document.getElementById("tlNoteFeedback");
  const formEl = document.getElementById("tlAddNoteForm");

  async function loadNotes() {
   if (!listEl) return;
   try {
    const res = await window.TraceLabAPI?.apiFetch(
     `/api/v1/notes?subject=${encodeURIComponent(code)}&topicKey=${encodeURIComponent(topicKey)}`
    );
    const notes = res?.notes || [];
    if (!notes.length) {
     listEl.innerHTML = '<div class="muted" style="font-size:12.5px">No student notes on this topic yet — be the first to contribute an elaboration and earn <b>+10 XP</b>!</div>';
     return;
    }
    listEl.innerHTML = notes
     .map(
      (n) =>
       `<article class="tl-collab-note">` +
       `<div class="tl-collab-meta"><b>${esc(n.authorName)} · ${esc(new Date(n.updatedAt).toLocaleDateString())}</b>` +
       `<div class="row">` +
       `<button type="button" class="tl-vote-btn ${n.voted ? "is-voted" : ""}" data-note-vote="${esc(n.id)}" style="padding:4px 10px;font-size:11.5px">▲ ${n.upvotes}</button>` +
       (n.canDelete ? `<button type="button" data-note-del="${esc(n.id)}" style="padding:4px 9px;font-size:11px;color:var(--red)">Delete</button>` : "") +
       `</div></div>` +
       `<strong style="font-size:14px">${esc(n.title)}</strong>` +
       `<p style="margin:0;white-space:pre-wrap;font-size:13px;line-height:1.55">${esc(n.content)}</p>` +
       `</article>`
     )
     .join("");
   } catch {
    if (listEl) listEl.innerHTML = '<div class="muted" style="font-size:12.5px">Collaborative notes load automatically once connected to Cloudflare Workers.</div>';
   }
  }

  document.getElementById("tlToggleNoteForm")?.addEventListener("click", () => {
   if (!window.TraceLabAPI?.state?.authenticated) {
    window.TraceLabAccess?.showUpgrade?.();
    return;
   }
   formEl.hidden = !formEl.hidden;
  });

  document.getElementById("tlCancelNoteBtn")?.addEventListener("click", () => {
   formEl.hidden = true;
  });

  formEl?.addEventListener("submit", async (e) => {
   e.preventDefault();
   if (!window.TraceLabAPI?.state?.authenticated) {
    window.TraceLabAccess?.showUpgrade?.();
    return;
   }
   try {
    const res = await window.TraceLabAPI.apiFetch("/api/v1/notes", {
     method: "POST",
     body: JSON.stringify({
      subjectCode: code,
      topicKey,
      topicName,
      title: document.getElementById("tlNoteTitle").value,
      content: document.getElementById("tlNoteContent").value,
     }),
    });
    e.target.reset();
    formEl.hidden = true;
    if (fbEl) fbEl.textContent = `Published! Earned +${res?.pointsEarned || 10} XP.`;
    window.TraceLabAPI?.bootstrap?.();
    await loadNotes();
   } catch (err) {
    if (fbEl) fbEl.textContent = "Could not publish note: " + (err?.message || "error");
   }
  });

  listEl?.addEventListener("click", async (e) => {
   const voteBtn = e.target.closest("[data-note-vote]");
   if (voteBtn) {
    if (!window.TraceLabAPI?.state?.authenticated) {
     window.TraceLabAccess?.showUpgrade?.();
     return;
    }
    await window.TraceLabAPI.apiFetch(`/api/v1/notes/${encodeURIComponent(voteBtn.dataset.noteVote)}/vote`, { method: "POST" });
    await loadNotes();
    return;
   }
   const delBtn = e.target.closest("[data-note-del]");
   if (delBtn) {
    await window.TraceLabAPI.apiFetch(`/api/v1/notes/${encodeURIComponent(delBtn.dataset.noteDel)}`, { method: "DELETE" });
    await loadNotes();
   }
  });

  await loadNotes();
 }

 window.addEventListener("tracelab:topic-rendered", (e) => {
  mountNotesSection(e.detail);
 });
})();
