(() => {
 "use strict";

 function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
 }

 function attachCodeLaunch(content, code) {
  if (content.querySelector("#tlLaunchCompBtn")) return;
  const firstPre = content.querySelector("pre");
  if (!firstPre) return;
  const bar = document.createElement("div");
  bar.className = "row";
  bar.style.margin = "8px 0 12px";
  const langGuess = code === "INT108" ? "python" : code === "CSE310" ? "java" : code === "CSE326" ? "javascript" : code === "CSE101" ? "c" : "cpp";
  bar.innerHTML = `<button type="button" id="tlLaunchCompBtn" class="primary" style="font-size:12px">⌘ Run &amp; Debug in Compiler + AI Bot →</button>`;
  firstPre.parentNode.insertBefore(bar, firstPre);
  bar.querySelector("#tlLaunchCompBtn").addEventListener("click", () => {
   window.TraceLabCompilerAI?.open(firstPre.textContent || "", langGuess);
  });
 }

 function buildInteractiveWidget(detail) {
  const name = (detail.topicName || "").toLowerCase();
  const code = detail.code || "CSE205";

  // 1. Dijkstra / Weighted Graph Shortest Path Stepper
  if (name.includes("dijkstra") || name.includes("shortest") || name.includes("bellman") || name.includes("mst") || name.includes("kruskal") || name.includes("prim")) {
   const frames = [
    { active: "0", pq: "(0, dist=0)", dist: [0, "∞", "∞", "∞", "∞"], note: "Start at source vertex 0. Relax outgoing edges (0→1 w=4), (0→2 w=1)." },
    { active: "2", pq: "(2,1), (1,4)", dist: [0, 4, 1, "∞", "∞"], note: "Pop min vertex 2 (dist=1). Edge 2→1 (1+2=3 < 4) improves dist[1]=3; 2→3 sets dist[3]=6." },
    { active: "1", pq: "(1,3), (3,6)", dist: [0, 3, 1, 6, "∞"], note: "Pop vertex 1 (dist=3). Edge 1→4 improves dist[4]=8." },
    { active: "3", pq: "(3,6), (4,8)", dist: [0, 3, 1, 6, 8], note: "Pop vertex 3 (dist=6). Edge 3→4 (6+1=7 < 8) lowers dist[4]=7!" },
    { active: "4", pq: "empty", dist: [0, 3, 1, 6, 7], note: "Done! Final shortest distances from vertex 0: [0, 3, 1, 6, 7]." },
   ];
   return { title: "Interactive Graph Relaxation Tracer", frames, renderFrame: (f) => `<div class="row" style="gap:8px;flex-wrap:wrap">${f.dist.map((d, i) => `<div class="tl-elab-box" style="min-width:74px;text-align:center;border-color:${String(i) === f.active ? "var(--accent)" : "var(--line)"}"><b>Vertex ${i}</b><span>dist = ${d}</span></div>`).join("")}</div><div class="explain" style="margin-top:10px"><b>Priority Queue:</b> ${esc(f.pq)}<br>${esc(f.note)}</div>` };
  }

  // 2. Dynamic Programming / Knapsack / Fibonacci / Memoization Table Stepper
  if (name.includes("dynamic") || name.includes("knapsack") || name.includes("memo") || name.includes("greedy")) {
   const frames = [
    { row: [0, 0, 0, 0, 0, 0], note: "Base row dp[0][*] = 0 with 0 items available." },
    { row: [0, 1, 1, 1, 1, 1], note: "Item 1 (wt=1, val=1): fits capacity w>=1 -> dp=[0,1,1,1,1,1]." },
    { row: [0, 1, 1, 4, 5, 5], note: "Item 2 (wt=3, val=4): at w=4 take max(dp[1][4], 4 + dp[1][1]) = 5." },
    { row: [0, 1, 1, 4, 5, 7], note: "Item 3 (wt=4, val=5): optimum dp[3][5] = max(5, 5 + dp[2][1]) = 7!" },
   ];
   return { title: "Interactive DP Table State Transition", frames, renderFrame: (f) => `<div class="row" style="gap:6px">${f.row.map((v, w) => `<div class="tl-elab-box" style="min-width:60px;text-align:center"><b>W=${w}</b><span>${v}</span></div>`).join("")}</div><div class="explain" style="margin-top:10px">${esc(f.note)}</div>` };
  }

  // 3. DBMS SQL / Normalization / ACID visualizer
  if (code === "INT306") {
   const frames = [
    { stage: "1 · FROM / JOIN", sql: "Students ⋈ Enrollments ON sid", note: "Combine matching tuples across relations first." },
    { stage: "2 · WHERE", sql: "WHERE semester = 3", note: "Filter raw rows before any grouping." },
    { stage: "3 · GROUP BY", sql: "GROUP BY course_code", note: "Partition surviving rows into buckets per course." },
    { stage: "4 · HAVING", sql: "HAVING COUNT(*) >= 10", note: "Keep only course groups meeting the aggregate threshold." },
    { stage: "5 · SELECT & ORDER", sql: "SELECT course_code, AVG(marks) ORDER BY 2 DESC", note: "Project final columns and sort result tuples." },
   ];
   return { title: "Interactive SQL Query Execution Pipeline", frames, renderFrame: (f) => `<div class="tl-elab-box" style="border-color:var(--accent)"><b>Active Stage: ${esc(f.stage)}</b><code>${esc(f.sql)}</code></div><div class="explain" style="margin-top:10px">${esc(f.note)}</div>` };
  }

  // 4. Web Async Event Loop (CSE326)
  if (code === "CSE326") {
   const frames = [
    { stack: "main() -> console.log('A')", micro: "[]", macro: "[setTimeout]", note: "Synchronous call stack logs 'A' first." },
    { stack: "(empty)", micro: "[Promise.then('B')]", macro: "[setTimeout('C')]", note: "Call stack clears; Event Loop drains ALL Microtasks before Macrotasks!" },
    { stack: "Promise handler('B')", micro: "[]", macro: "[setTimeout('C')]", note: "Microtask logs 'B' second." },
    { stack: "Timer callback('C')", micro: "[]", macro: "[]", note: "Macrotask runs last and logs 'C' -> Final order: A, B, C." },
   ];
   return { title: "Interactive JS Event Loop Visualizer", frames, renderFrame: (f) => `<div class="tl-elab-grid"><div class="tl-elab-box"><b>Call Stack</b><span>${esc(f.stack)}</span></div><div class="tl-elab-box"><b>Microtask Queue</b><span>${esc(f.micro)}</span></div><div class="tl-elab-box"><b>Macrotask Queue</b><span>${esc(f.macro)}</span></div></div><div class="explain" style="margin-top:10px">${esc(f.note)}</div>` };
  }

  // 5. C Pointers / Python / OOP Memory Model
  if (code === "CSE101" || code === "INT108" || code === "CSE202" || code === "CSE310") {
   const frames = [
    { step: "Allocate Frame", cells: [{ addr: "0x1000", name: "x / obj", val: "42" }, { addr: "0x1008", name: "ptr / ref", val: "0x1000" }], note: "Stack frame allocates variable storage and reference pointer." },
    { step: "Dereference / Mutate", cells: [{ addr: "0x1000", name: "x / obj", val: "99" }, { addr: "0x1008", name: "ptr / ref", val: "0x1000" }], note: "Updating via pointer/reference modifies the target slot at 0x1000 directly." },
    { step: "Return & Release", cells: [{ addr: "0x1000", name: "(freed)", val: "99" }, { addr: "Heap", name: "GC / free()", val: "clean" }], note: "Scope exits cleanly without dangling references or memory leaks." },
   ];
   return { title: `Interactive ${code} Stack & Memory Trace`, frames, renderFrame: (f) => `<div class="row" style="gap:10px">${f.cells.map((c) => `<div class="tl-elab-box" style="min-width:140px"><b>${esc(c.addr)} · ${esc(c.name)}</b><code>${esc(c.val)}</code></div>`).join("")}</div><div class="explain" style="margin-top:10px"><b>${esc(f.step)}:</b> ${esc(f.note)}</div>` };
  }

  return null;
 }

 function attachInteractiveVisualizer(content, detail) {
  if (content.querySelector("#tlVizExtBox")) return;
  const widget = buildInteractiveWidget(detail);
  if (!widget) return;

  let stepIdx = 0;
  const box = document.createElement("section");
  box.id = "tlVizExtBox";
  box.className = "card";
  box.style.marginTop = "14px";

  function draw() {
   const f = widget.frames[stepIdx];
   const customTopic = /sort|search|linked|stack|queue/i.test(detail.topicName || "");
   const customControls = customTopic
    ? `<div class="card" style="margin:10px 0"><label for="tlVizCustomInput" style="display:block;font-weight:800;font-size:12px;margin-bottom:6px">Custom input</label>` +
      `<div class="row"><input id="tlVizCustomInput" value="5,1,4,2,8" aria-label="Custom visualization input" style="flex:1"><button type="button" id="tlVizApplyInput" class="primary">Apply</button></div></div>`
    : "";
   box.innerHTML =
    `<div class="row" style="justify-content:space-between">` +
    `<div><span class="pill">✦ DOMAIN SIMULATION · ${esc(detail.code)}</span><h3 style="margin:6px 0 4px">${esc(widget.title)}</h3></div>` +
    `<span class="muted" style="font-family:var(--font-mono);font-size:12px">Step ${stepIdx + 1} / ${widget.frames.length}</span>` +
    `</div>` +
    `<div style="margin-top:10px">${customControls}<div id="tlVizCustomFrame">${widget.renderFrame(f)}</div></div>` +
    `<div class="row" style="margin-top:12px">` +
    `<button type="button" id="tlVizPrev" ${stepIdx === 0 ? "disabled" : ""}>← Prev</button>` +
    `<button type="button" id="tlVizNext" class="primary" ${stepIdx >= widget.frames.length - 1 ? "disabled" : ""}>Next Step →</button>` +
    `<button type="button" id="tlVizReset">Reset</button>` +
    `</div>`;
   box.querySelector("#tlVizPrev")?.addEventListener("click", () => { if (stepIdx > 0) { stepIdx--; draw(); } });
   box.querySelector("#tlVizNext")?.addEventListener("click", () => { if (stepIdx < widget.frames.length - 1) { stepIdx++; draw(); } });
   box.querySelector("#tlVizReset")?.addEventListener("click", () => { stepIdx = 0; draw(); });
   box.querySelector("#tlVizApplyInput")?.addEventListener("click", () => {
    const inputEl = box.querySelector("#tlVizCustomInput");
    const values = String(inputEl?.value || "").split(",").map((v) => Number(v.trim())).filter((v) => Number.isFinite(v));
    if (!values.length) return;
    const name = (detail.topicName || "").toLowerCase();
    if (name.includes("sort")) {
     const frames = [];
     let arr = values.slice();
     frames.push({ active: "-1", arr: arr.slice(), note: "Starting array." });
     for (let i = 0; i < arr.length - 1; i += 1) {
      for (let j = 0; j < arr.length - i - 1; j += 1) {
       if (arr[j] > arr[j + 1]) {
        [arr[j], arr[j + 1]] = [arr[j + 1], arr[j]];
        frames.push({ active: `${j}-${j + 1}`, arr: arr.slice(), note: `Swapped ${arr[j + 1]} and ${arr[j]}.` });
       }
      }
     }
     widget.frames = frames.map((frame) => ({ ...frame, renderFrame: null }));
     widget.renderFrame = (f) => `<div class="row" style="gap:8px">${f.arr.map((v, i) => `<div class="tl-elab-box" style="min-width:58px;text-align:center;border-color:${f.active?.includes(String(i)) ? "var(--accent)" : "var(--line)"}"><b>${i}</b><span>${v}</span></div>`).join("")}</div><div class="explain" style="margin-top:10px">${esc(f.note)}</div>`;
    } else {
     widget.frames = values.map((v, i) => ({ active: i, arr: values, note: `Inspect element ${v} at index ${i}.` }));
     widget.renderFrame = (f) => `<div class="row" style="gap:8px">${f.arr.map((v, i) => `<div class="tl-elab-box" style="min-width:58px;text-align:center;border-color:${i === f.active ? "var(--accent)" : "var(--line)"}"><b>${i}</b><span>${v}</span></div>`).join("")}</div><div class="explain" style="margin-top:10px">${esc(f.note)}</div>`;
    }
    stepIdx = 0;
    draw();
   });
  }
  draw();
  content.appendChild(box);
 }

 window.addEventListener("tracelab:topic-rendered", (e) => {
  const detail = e.detail || {};
  const content = document.getElementById("content");
  if (!content) return;
  if (detail.tab === "Code") attachCodeLaunch(content, detail.code);
  if (detail.tab === "Visualize") attachInteractiveVisualizer(content, detail);
 });
})();
