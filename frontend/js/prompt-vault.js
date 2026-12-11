(() => {
 "use strict";

 const BUILTIN_VAULT = [
  { id: "v-1", kind: "prompt", subjectCode: "CSE205", title: "Dry-Run & Invariant Debugger Prompt", description: "Make ChatGPT / Gemini walk through loop invariants step-by-step instead of just dumping code.", tags: "Prompt · DSA · Debugging", content: "Act as a senior algorithms tutor. Do NOT rewrite my whole function yet.\n1. State the loop invariant my code needs.\n2. Trace my exact code step-by-step on this failing input: [PASTE INPUT].\n3. Point out the exact line where the invariant breaks and show a minimal 2-line fix.\nCode:\n[PASTE CODE]" },
  { id: "v-2", kind: "template", subjectCode: "CSE205", title: "Competitive C++20 Fast I/O & Graph Template", description: "Clean header, fast cin/cout sync, min-heap alias, and BFS/Dijkstra skeleton.", tags: "C++ · Template · Graph", content: "#include <bits/stdc++.h>\nusing namespace std;\nusing ll = long long;\n\nint main() {\n    ios::sync_with_stdio(false);\n    cin.tie(nullptr);\n    int n, m;\n    if (!(cin >> n >> m)) return 0;\n    vector<vector<pair<int,int>>> adj(n);\n    for (int i = 0; i < m; ++i) {\n        int u, v, w; cin >> u >> v >> w;\n        adj[u].push_back({v, w});\n    }\n    return 0;\n}" },
  { id: "v-3", kind: "chatgpt-code", subjectCode: "INT108", title: "Python Sliding Window & Frequency Map Pattern", description: "Ready-to-run template solving Longest Substring Without Repeating Characters cleanly.", tags: "ChatGPT Code · Python · Sliding Window", content: "def longest_unique_substr(s: str) -> int:\n    last_seen = {}\n    left = best = 0\n    for right, ch in enumerate(s):\n        if ch in last_seen and last_seen[ch] >= left:\n            left = last_seen[ch] + 1\n        last_seen[ch] = right\n        best = max(best, right - left + 1)\n    return best\n\nprint(longest_unique_substr('abcabcbb'))" },
  { id: "v-4", kind: "prompt", subjectCode: "INT306", title: "Database Schema Normalization Auditor Prompt", description: "Ask AI to convert messy tables into lossless 3NF / BCNF schemas with SQL DDL.", tags: "Prompt · SQL · Normalization", content: "Inspect this table and its functional dependencies:\n[TABLE & FDs]\n1. Find all candidate keys.\n2. Identify any partial (2NF violation) or transitive (3NF violation) dependencies.\n3. Produce a lossless-join BCNF decomposition with PostgreSQL/SQLite CREATE TABLE DDL and foreign keys." },
  { id: "v-5", kind: "chatgpt-code", subjectCode: "CSE310", title: "Java Thread-Safe Singleton + Custom Comparator", description: "Modern Java patterns commonly tested in LPU CSE310 interviews & practicals.", tags: "ChatGPT Code · Java · Collections", content: "import java.util.*;\n\nrecord Task(String title, int priority) {}\n\npublic class Main {\n    public static void main(String[] args) {\n        PriorityQueue<Task> pq = new PriorityQueue<>(Comparator.comparingInt(Task::priority).reversed());\n        pq.add(new Task(\"Study AVL\", 5));\n        pq.add(new Task(\"SQL Lab\", 3));\n        while (!pq.isEmpty()) System.out.println(pq.poll());\n    }\n}" },
  { id: "v-6", kind: "template", subjectCode: "CSE326", title: "Responsive Modern Card & Fetch Helper Boilerplate", description: "Clean async fetch wrapper with AbortController timeout and zero-dependency grid.", tags: "Template · Web · JavaScript", content: "async function fetchJson(url, timeoutMs = 6000) {\n  const ctrl = new AbortController();\n  const timer = setTimeout(() => ctrl.abort(), timeoutMs);\n  try {\n    const res = await fetch(url, { signal: ctrl.signal });\n    if (!res.ok) throw new Error('HTTP ' + res.status);\n    return await res.json();\n  } finally {\n    clearTimeout(timer);\n  }\n}" },

  { id: "v-7", kind: "prompt", subjectCode: "CSE205", title: "DSA Complexity & Invariant Reviewer", description: "Check correctness, invariants and Big-O claims against an actual implementation.", tags: "DSA · Complexity · Review", content: "Act as a rigorous DSA reviewer. Given my problem statement and code: (1) state the required invariant or correctness argument, (2) trace one normal and two boundary inputs, (3) derive time and auxiliary-space complexity from the loops/data structures, (4) identify counterexamples, (5) suggest the smallest correct fix. Do not invent requirements. Problem: [PASTE]. Code: [PASTE]." },
  { id: "v-8", kind: "prompt", subjectCode: "CSE205", title: "Graph Algorithm Walkthrough Builder", description: "Generate a verifiable trace for BFS, DFS, shortest paths or topological sorting.", tags: "DSA · Graphs · Dry Run", content: "Teach this graph algorithm using a small labelled graph. Show adjacency representation, initial state, queue/stack/priority queue, each visited or relaxed edge, parent/distance arrays after every step, final result and complexity. Explain tie-breaking and unreachable vertices. Algorithm: [NAME]. Graph: [INPUT]." },
  { id: "v-9", kind: "prompt", subjectCode: "CSE202", title: "C++ OOP Design & Polymorphism Coach", description: "Review class design, inheritance, virtual dispatch, lifetime and object ownership.", tags: "C++ · OOP · Design", content: "Review this C++ design. Explain object lifetime, base/derived construction and destruction, virtual dispatch, copy/move behavior, ownership and possible slicing. Identify undefined behavior or resource leaks. Provide a minimal corrected example and explain why it is correct. Requirements: [PASTE]. Code: [PASTE]." },
  { id: "v-10", kind: "prompt", subjectCode: "CSE202", title: "C++ Memory & RAII Debugger", description: "Find double frees, dangling references, leaks and unsafe ownership.", tags: "C++ · Memory · Debugging", content: "Act as a C++ memory-safety reviewer. Inspect this code for leaks, double deletion, use-after-free, invalid references, accidental shallow copies and exception-safety issues. Identify the owning object for each resource, recommend RAII/smart-pointer usage where suitable, and give the smallest safe patch. Code: [PASTE]." },
  { id: "v-11", kind: "prompt", subjectCode: "CSE310", title: "Java Exception & Collections Reviewer", description: "Review exception flow, resource lifetime and collection contract choices.", tags: "Java · Collections · Review", content: "Review this Java code for correctness and maintainability. Check equals/hashCode contracts, collection complexity, mutability, null handling, exception propagation and resource closing. Provide test cases for normal, empty and invalid input. Explain each finding and return a minimal corrected version. Code: [PASTE]." },
  { id: "v-12", kind: "template", subjectCode: "CSE310", title: "Java Unit Test Starter", description: "A small JUnit-style arrange/act/assert template for edge-focused tests.", tags: "Java · Testing · Template", content: "import static org.junit.jupiter.api.Assertions.*;\nimport org.junit.jupiter.api.Test;\n\nclass FeatureTest {\n    @Test\n    void handlesTypicalInput() {\n        // Arrange\n        var input = 5;\n        // Act\n        var result = Feature.compute(input);\n        // Assert\n        assertEquals(25, result);\n    }\n\n    @Test\n    void handlesBoundaryInput() {\n        assertEquals(0, Feature.compute(0));\n    }\n}" },
  { id: "v-13", kind: "prompt", subjectCode: "CSE326", title: "Frontend Accessibility & Responsive Audit", description: "Audit semantic HTML, keyboard interaction, labels, focus and small-screen layout.", tags: "Web · Accessibility · UI", content: "Audit this page against practical WCAG 2.2 AA expectations. Check semantic structure, heading order, accessible names, keyboard-only use, focus visibility, contrast, form errors, responsive overflow and reduced motion. Return findings with severity, affected component, reproduction steps and concrete fixes. Do not invent screenshots or test results. Code: [PASTE]." },
  { id: "v-14", kind: "prompt", subjectCode: "CSE326", title: "API Contract & Browser Security Reviewer", description: "Check HTTP semantics, validation, authorization, CORS and safe DOM rendering.", tags: "Web · API · Security", content: "Review this frontend/API flow. Trace request and response shapes, status codes, validation, authorization, CORS, credential handling, error states and safe DOM rendering. Distinguish a browser CORS restriction from server authorization. Identify realistic abuse cases and recommend minimal safe changes. Route and code: [PASTE]." },
  { id: "v-15", kind: "prompt", subjectCode: "INT108", title: "Python Code Review & Edge-Case Generator", description: "Find mutability, iteration, exception and algorithmic issues with tests.", tags: "Python · Debugging · Testing", content: "Review this Python function. Check type assumptions, mutable defaults, aliasing, iterator exhaustion, exception handling and complexity. Create tests for typical, empty, singleton, duplicate, boundary and invalid inputs where relevant. Explain expected outputs before showing a minimal patch. Code: [PASTE]." },
  { id: "v-16", kind: "template", subjectCode: "INT108", title: "Python Function & Test Skeleton", description: "Reusable typed function outline with explicit edge cases.", tags: "Python · Template · Tests", content: "from typing import Sequence\n\ndef solve(values: Sequence[int]) -> int:\n    \"\"\"Return the result for the documented input contract.\"\"\"\n    if not values:\n        return 0  # Replace with the problem's specified empty-input behavior.\n    # Implement the core algorithm here.\n    raise NotImplementedError\n\n\ndef test_solve() -> None:\n    assert solve([1, 2, 3]) == 0  # Replace expected result.\n    assert solve([]) == 0\n" },
  { id: "v-17", kind: "prompt", subjectCode: "INT306", title: "SQL Query Plan & Index Tuning Coach", description: "Review query plans and suggest indexes based on measured predicates and joins.", tags: "SQL · Performance · DBMS", content: "Act as a database performance engineer. Review the SQL, schema, indexes and EXPLAIN plan I provide. Identify scans, join cardinality issues, non-sargable predicates and unnecessary sorting. Recommend only indexes justified by the query workload, and explain their write/storage cost. Do not assume an index is used without plan evidence. SQL/schema/plan: [PASTE]." },
  { id: "v-18", kind: "prompt", subjectCode: "INT306", title: "Database Normalization & Transaction Reviewer", description: "Analyze functional dependencies, normal forms and concurrent update risks.", tags: "DBMS · Normalization · Transactions", content: "Review this schema and transaction scenario. Derive candidate keys and functional dependencies from the information supplied, identify the highest justified normal form, show any update anomalies, and propose a decomposition with lossless-join/dependency-preservation discussion. Then review transaction anomalies and suitable isolation/locking. Schema and requirements: [PASTE]." },
  { id: "v-19", kind: "prompt", subjectCode: "CSE101", title: "C Pointers & Undefined-Behavior Debugger", description: "Inspect pointer arithmetic, bounds, allocation, lifetime and format strings.", tags: "C · Pointers · Debugging", content: "Act as a C systems programmer. Inspect this code for out-of-bounds access, invalid pointer arithmetic, NULL dereferences, lifetime errors, leaks, format-string mismatches and integer overflow. Explain which behavior is defined, implementation-defined or undefined. Provide a minimal fix and compile-time/runtime checks. Code: [PASTE]." },
  { id: "v-20", kind: "prompt", subjectCode: "ALL", title: "Exam Revision Plan from Syllabus & Time Budget", description: "Generate a realistic revision plan with recall, problem practice and spaced review.", tags: "Study · Exams · Planning", content: "Build an exam revision plan using only the syllabus and time budget I provide. Prioritize prerequisite concepts and high-weight topics, schedule active recall and timed practice, include short spaced-review checkpoints, and reserve time for error review. Do not claim predicted exam questions. Syllabus: [PASTE]. Exam date: [DATE]. Available study hours per day: [HOURS]." },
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
    `<div class="tl-studio-hero"><div><span class="tl-section-kicker">CURATED DEVELOPER TOOLKIT</span><h1>Premium Prompts, Templates &amp; ChatGPT Codes</h1><p class="muted" style="margin:0">${items.length} curated prompts &amp; ready-to-run engineering templates.</p></div>` +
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
