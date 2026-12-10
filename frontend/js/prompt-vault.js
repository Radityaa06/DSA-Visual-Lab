(() => {
 "use strict";

 const BUILTIN_VAULT = [
  { id: "v-1", kind: "prompt", subjectCode: "CSE205", title: "Dry-Run & Invariant Debugger Prompt", description: "Make ChatGPT / Gemini walk through loop invariants step-by-step instead of just dumping code.", tags: "Prompt · DSA · Debugging", content: "Act as a senior algorithms tutor. Do NOT rewrite my whole function yet.\n1. State the loop invariant my code needs.\n2. Trace my exact code step-by-step on this failing input: [PASTE INPUT].\n3. Point out the exact line where the invariant breaks and show a minimal 2-line fix.\nCode:\n[PASTE CODE]" },
  { id: "v-2", kind: "template", subjectCode: "CSE205", title: "Competitive C++20 Fast I/O & Graph Template", description: "Clean header, fast cin/cout sync, min-heap alias, and BFS/Dijkstra skeleton.", tags: "C++ · Template · Graph", content: "#include <bits/stdc++.h>\nusing namespace std;\nusing ll = long long;\n\nint main() {\n    ios::sync_with_stdio(false);\n    cin.tie(nullptr);\n    int n, m;\n    if (!(cin >> n >> m)) return 0;\n    vector<vector<pair<int,int>>> adj(n);\n    for (int i = 0; i < m; ++i) {\n        int u, v, w; cin >> u >> v >> w;\n        adj[u].push_back({v, w});\n    }\n    return 0;\n}" },
  { id: "v-3", kind: "chatgpt-code", subjectCode: "INT108", title: "Python Sliding Window & Frequency Map Pattern", description: "Ready-to-run template solving Longest Substring Without Repeating Characters cleanly.", tags: "ChatGPT Code · Python · Sliding Window", content: "def longest_unique_substr(s: str) -> int:\n    last_seen = {}\n    left = best = 0\n    for right, ch in enumerate(s):\n        if ch in last_seen and last_seen[ch] >= left:\n            left = last_seen[ch] + 1\n        last_seen[ch] = right\n        best = max(best, right - left + 1)\n    return best\n\nprint(longest_unique_substr('abcabcbb'))" },
  { id: "v-4", kind: "prompt", subjectCode: "INT306", title: "Database Schema Normalization Auditor Prompt", description: "Ask AI to convert messy tables into lossless 3NF / BCNF schemas with SQL DDL.", tags: "Prompt · SQL · Normalization", content: "Inspect this table and its functional dependencies:\n[TABLE & FDs]\n1. Find all candidate keys.\n2. Identify any partial (2NF violation) or transitive (3NF violation) dependencies.\n3. Produce a lossless-join BCNF decomposition with PostgreSQL/SQLite CREATE TABLE DDL and foreign keys." },
  { id: "v-5", kind: "chatgpt-code", subjectCode: "CSE310", title: "Java Thread-Safe Singleton + Custom Comparator", description: "Modern Java patterns commonly tested in LPU CSE310 interviews & practicals.", tags: "ChatGPT Code · Java · Collections", content: "import java.util.*;\n\nrecord Task(String title, int priority) {}\n\npublic class Main {\n    public static void main(String[] args) {\n        PriorityQueue<Task> pq = new PriorityQueue<>(Comparator.comparingInt(Task::priority).reversed());\n        pq.add(new Task(\"Study AVL\", 5));\n        pq.add(new Task(\"SQL Lab\", 3));\n        while (!pq.isEmpty()) System.out.println(pq.poll());\n    }\n}" },
  { id: "v-6", kind: "template", subjectCode: "CSE326", title: "Responsive Modern Card & Fetch Helper Boilerplate", description: "Clean async fetch wrapper with AbortController timeout and zero-dependency grid.", tags: "Template · Web · JavaScript", content: "async function fetchJson(url, timeoutMs = 6000) {\n  const ctrl = new AbortController();\n  const timer = setTimeout(() => ctrl.abort(), timeoutMs);\n  try {\n    const res = await fetch(url, { signal: ctrl.signal });\n    if (!res.ok) throw new Error('HTTP ' + res.status);\n    return await res.json();\n  } finally {\n    clearTimeout(timer);\n  }\n}" },
 ];

 function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
 }

 async function openVault() {
  if (typeof window.__tracelabEnterStudioMode === "function") {
   window.__tracelabEnterStudioMode(
    "vault",
    "PROMPT VAULT · TEMPLATES & CHATGPT CODES",
    "Premium Prompts, Templates & Code Library",
    "Copy proven AI study prompts, reusable starter boilerplates, and verified ChatGPT engineering snippets."
   );
  }

  let items = [...BUILTIN_VAULT];
  let kindFilter = "all";
  let query = "";

  try {
   const res = await window.TraceLabAPI?.request("/api/v1/prompts");
   if (Array.isArray(res?.prompts) && res.prompts.length) {
    items = [...res.prompts.map((p) => ({ ...p, subjectCode: p.subject_code })), ...BUILTIN_VAULT];
   }
  } catch {}

  function render() {
   const host = document.getElementById("content");
   if (!host) return;
   const q = query.trim().toLowerCase();
   const visible = items.filter((item) => {
    if (kindFilter !== "all" && item.kind !== kindFilter) return false;
    if (!q) return true;
    return (
     (item.title || "").toLowerCase().includes(q) ||
     (item.description || "").toLowerCase().includes(q) ||
     (item.tags || "").toLowerCase().includes(q) ||
     (item.subjectCode || "").toLowerCase().includes(q)
    );
   });

   host.innerHTML =
    `<section class="tl-studio-shell">` +
    `<div class="tl-studio-hero"><div><span class="tl-section-kicker">CURATED DEVELOPER TOOLKIT</span><h1>Premium Prompts, Templates &amp; ChatGPT Codes</h1><p class="muted" style="margin:0">${items.length} curated prompts &amp; ready-to-run templates. Admins can publish more from Admin Panel.</p></div>` +
    `<button type="button" id="pvHomeBtn">⌂ Overview</button></div>` +
    `<div class="row" style="justify-content:space-between">` +
    `<div class="row">` +
    [["all", "All"], ["prompt", "AI Prompts"], ["template", "Code Templates"], ["chatgpt-code", "ChatGPT Codes"]]
     .map(([k, lbl]) => `<button type="button" data-pv-kind="${k}" class="tl-sem-pill ${kindFilter === k ? "is-active" : ""}">${lbl}</button>`)
     .join("") +
    `</div>` +
    `<input type="search" id="pvSearch" value="${esc(query)}" placeholder="Search prompts, templates, languages…" style="min-width:240px">` +
    `</div>` +
    `<div class="grid">` +
    (visible.length
     ? visible
        .map(
         (it, idx) =>
          `<div class="card">` +
          `<div class="row" style="justify-content:space-between"><span class="pill">${esc((it.kind || "").toUpperCase())} · ${esc(it.subjectCode || "ALL")}</span><small class="muted">${esc(it.tags || "")}</small></div>` +
          `<h3 style="margin:10px 0 4px">${esc(it.title)}</h3>` +
          `<p class="muted" style="margin:0 0 10px;font-size:13px">${esc(it.description || "")}</p>` +
          `<pre style="font-size:11.5px;max-height:200px">${esc(it.content)}</pre>` +
          `<div class="row" style="margin-top:10px">` +
          `<button type="button" class="primary" data-pv-copy="${idx}">📋 Copy Snippet</button>` +
          (it.kind !== "prompt" ? `<button type="button" data-pv-comp="${idx}">⌘ Open in Compiler</button>` : "") +
          `</div></div>`
        )
        .join("")
     : '<div class="card">No matching items found.</div>') +
    `</div></section>`;

   document.getElementById("pvHomeBtn")?.addEventListener("click", () => window.__tracelabGoHome?.());
   document.querySelectorAll("[data-pv-kind]").forEach((b) =>
    b.addEventListener("click", () => { kindFilter = b.dataset.pvKind; render(); })
   );
   document.getElementById("pvSearch")?.addEventListener("input", (e) => {
    query = e.target.value;
    render();
    document.getElementById("pvSearch")?.focus();
   });
   document.querySelectorAll("[data-pv-copy]").forEach((b) =>
    b.addEventListener("click", async () => {
     const item = visible[Number(b.dataset.pvCopy)];
     if (!item) return;
     try { await navigator.clipboard.writeText(item.content); b.textContent = "✓ Copied!"; setTimeout(() => { b.textContent = "📋 Copy Snippet"; }, 1400); } catch {}
    })
   );
   document.querySelectorAll("[data-pv-comp]").forEach((b) =>
    b.addEventListener("click", () => {
     const item = visible[Number(b.dataset.pvComp)];
     if (!item) return;
     const l = item.subjectCode === "INT108" ? "python" : item.subjectCode === "CSE310" ? "java" : item.subjectCode === "CSE326" ? "javascript" : "cpp";
     window.TraceLabCompilerAI?.open(item.content, l);
    })
   );
  }

  render();
 }

 window.TraceLabPromptVault = { open: openVault };
})();
