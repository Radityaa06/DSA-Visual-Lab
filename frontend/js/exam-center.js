(() => {
 "use strict";

 const BUILTIN_QUESTIONS = [
  // CSE205 DSA
  { id: "b-dsa-1", subjectCode: "CSE205", question: "What is the worst-case time complexity of searching for a key in a balanced AVL tree with n nodes?", options: ["O(1)", "O(log n)", "O(n)", "O(n log n)"], correctIndex: 1, explanation: "AVL trees maintain height balance O(log n), guaranteeing O(log n) lookup even in the worst case.", points: 10 },
  { id: "b-dsa-2", subjectCode: "CSE205", question: "Which tree traversal prints keys of a Binary Search Tree in non-decreasing sorted order?", options: ["Preorder", "Inorder", "Postorder", "Level-order"], correctIndex: 1, explanation: "Inorder traversal visits Left subtree → Root → Right subtree, producing sorted keys for a BST.", points: 10 },
  { id: "b-dsa-3", subjectCode: "CSE205", question: "Which data structure is primarily used by Breadth-First Search (BFS) on an unweighted graph?", options: ["Stack", "Queue", "Min-Heap", "Disjoint Set"], correctIndex: 1, explanation: "BFS explores vertices level by level using a FIFO Queue.", points: 10 },
  { id: "b-dsa-4", subjectCode: "CSE205", question: "Dijkstra's shortest-path algorithm fails when graphs contain:", options: ["Cycles", "Disconnected components", "Negative edge weights", "Equal edge weights"], correctIndex: 2, explanation: "Greedy relaxation assumes non-negative edge weights; Bellman-Ford handles negative weights.", points: 10 },
  { id: "b-dsa-5", subjectCode: "CSE205", question: "In Open Addressing hashing, which probing avoids primary clustering completely (given coprime step)?", options: ["Linear probing", "Quadratic probing", "Double hashing", "Chaining"], correctIndex: 2, explanation: "Double hashing uses a second hash function h2(k) so probe steps differ per key, avoiding both primary and secondary clustering.", points: 10 },
  // CSE202 OOP
  { id: "b-oop-1", subjectCode: "CSE202", question: "Which C++ mechanism resolves the Diamond Problem in multiple inheritance?", options: ["Friend class", "Virtual base class", "Pure virtual function", "Mutable keyword"], correctIndex: 1, explanation: "Declaring the shared base class with virtual inheritance ensures only one shared subobject exists.", points: 10 },
  { id: "b-oop-2", subjectCode: "CSE202", question: "Runtime polymorphism in C++ relies on which combination?", options: ["Function overloading + static binding", "Virtual function + base class pointer/reference", "Inline function + templates", "Friend function + constructor"], correctIndex: 1, explanation: "Calling a virtual function via a base pointer or reference dispatches dynamically using the vptr/vtable.", points: 10 },
  { id: "b-oop-3", subjectCode: "CSE202", question: "Why should a polymorphic base class declare its destructor as virtual?", options: ["To overload delete operator", "To prevent object slicing", "So deleting through a base pointer invokes the derived destructor first", "To enable copy elision"], correctIndex: 2, explanation: "Without a virtual destructor, deleting a derived object via a base pointer triggers undefined behavior / leaks derived resources.", points: 10 },
  { id: "b-oop-4", subjectCode: "CSE202", question: "Which C++ operator CANNOT be overloaded?", options: ["+", "[]", "::", "()"], correctIndex: 2, explanation: "Scope resolution (::), sizeof, ., .*, and ?: cannot be overloaded in C++.", points: 10 },
  // CSE310 Java
  { id: "b-java-1", subjectCode: "CSE310", question: "In Java, which collection guarantees unique elements AND insertion order?", options: ["HashSet", "TreeSet", "LinkedHashSet", "PriorityQueue"], correctIndex: 2, explanation: "LinkedHashSet combines hash table lookup with a doubly linked list preserving insertion order.", points: 10 },
  { id: "b-java-2", subjectCode: "CSE310", question: "Which keyword prevents a method in Java from being overridden by subclasses?", options: ["static", "final", "abstract", "volatile"], correctIndex: 1, explanation: "Marking a method final locks its implementation against subclass overriding.", points: 10 },
  { id: "b-java-3", subjectCode: "CSE310", question: "Which exception is checked at compile time in Java?", options: ["NullPointerException", "ArithmeticException", "IOException", "ArrayIndexOutOfBoundsException"], correctIndex: 2, explanation: "IOException extends Exception (not RuntimeException), making it a checked exception.", points: 10 },
  // CSE326 Web
  { id: "b-web-1", subjectCode: "CSE326", question: "Which CSS display mode creates two-dimensional row and column track layouts?", options: ["display: block", "display: flex", "display: grid", "display: inline-block"], correctIndex: 2, explanation: "CSS Grid natively manages simultaneous 2D rows and columns; Flexbox is primarily 1D.", points: 10 },
  { id: "b-web-2", subjectCode: "CSE326", question: "Which HTTP method is idempotent and replaces the target representation completely?", options: ["POST", "PUT", "CONNECT", "PATCH"], correctIndex: 1, explanation: "PUT is defined as an idempotent full replacement of the resource at the target URI.", points: 10 },
  { id: "b-web-3", subjectCode: "CSE326", question: "In the Event Loop, which queue runs before the next macrotask (setTimeout)?", options: ["Render queue", "Microtask queue (Promise.then)", "Worker queue", "Idle callback"], correctIndex: 1, explanation: "All pending microtasks (e.g. resolved Promise callbacks) drain completely before moving to the next macrotask.", points: 10 },
  // INT108 Python
  { id: "b-py-1", subjectCode: "INT108", question: "Which built-in Python container is immutable and hashable (when containing hashable elements)?", options: ["list", "dict", "set", "tuple"], correctIndex: 3, explanation: "Tuples are immutable sequences and can be used as dictionary keys if all inner elements are hashable.", points: 10 },
  { id: "b-py-2", subjectCode: "INT108", question: "What does `enumerate(['a','b'], start=1)` yield on its first iteration?", options: ["(0, 'a')", "(1, 'a')", "('a', 1)", "[1, 'a']"], correctIndex: 1, explanation: "Passing start=1 starts counting indices from 1, yielding (1, 'a').", points: 10 },
  { id: "b-py-3", subjectCode: "INT108", question: "Why should mutable default arguments like `def f(x=[]):` be avoided in Python?", options: ["SyntaxError at runtime", "The default list is created once at function definition and shared across calls", "Lists cannot be inside parameters", "Recursion limit drops"], correctIndex: 1, explanation: "Default expressions evaluate once at def-time, causing state leaks across invocations; use None instead.", points: 10 },
  // INT306 DBMS
  { id: "b-db-1", subjectCode: "INT306", question: "Which normal form removes transitive dependencies of non-prime attributes on candidate keys?", options: ["1NF", "2NF", "3NF", "4NF"], correctIndex: 2, explanation: "Third Normal Form (3NF) eliminates non-prime transitive dependencies while 2NF removes partial dependencies.", points: 10 },
  { id: "b-db-2", subjectCode: "INT306", question: "Which ACID property ensures committed transactions survive system crashes?", options: ["Atomicity", "Consistency", "Isolation", "Durability"], correctIndex: 3, explanation: "Durability guarantees committed writes persist in non-volatile storage / WAL despite crashes.", points: 10 },
  { id: "b-db-3", subjectCode: "INT306", question: "Which SQL clause filters groups AFTER `GROUP BY` aggregation?", options: ["WHERE", "HAVING", "ORDER BY", "DISTINCT"], correctIndex: 1, explanation: "WHERE filters rows before grouping; HAVING filters grouped rows after aggregates are computed.", points: 10 },
  // CSE101 C Programming
  { id: "b-c-1", subjectCode: "CSE101", question: "If `int *p` points to `int arr[5]` element 0 on a 64-bit system where sizeof(int)=4, what does `p + 2` advance by?", options: ["2 bytes", "4 bytes", "8 bytes", "16 bytes"], correctIndex: 2, explanation: "Pointer arithmetic scales by sizeof(*p): 2 * 4 bytes = 8 bytes.", points: 10 },
  { id: "b-c-2", subjectCode: "CSE101", question: "Which C standard library function allocates zero-initialized contiguous memory for an array?", options: ["malloc", "calloc", "realloc", "free"], correctIndex: 1, explanation: "calloc(nmemb, size) allocates memory and initializes all bits to zero.", points: 10 },
  { id: "b-c-3", subjectCode: "CSE101", question: "What is the key difference between a `struct` and a `union` in C?", options: ["Unions cannot hold arrays", "Union members share the same memory location", "Structs have no padding", "Unions do not allow pointers"], correctIndex: 1, explanation: "In a union, all members overlap starting at the same base address; total size equals the largest member (plus alignment).", points: 10 },
 ];

 const CHEAT_SHEETS = [
  { code: "CSE205", title: "Sorting & Graph Complexities", items: ["QuickSort: Avg O(n log n), Worst O(n²), In-place", "MergeSort: Always O(n log n), Stable, Space O(n)", "HeapSort: Always O(n log n), In-place, Unstable", "BFS / DFS: O(V + E) adjacency list", "Dijkstra (Min-Heap): O((V + E) log V) · Non-negative weights"] },
  { code: "INT306", title: "DBMS Normalization & Keys", items: ["1NF: Atomic attribute values", "2NF: No partial dependency on part of composite key", "3NF: No transitive dependency (X → A: X is superkey or A is prime)", "BCNF: Every non-trivial FD X → Y has superkey X", "Join Order: WHERE → GROUP BY → HAVING → SELECT → ORDER BY"] },
  { code: "CSE202 / CSE310", title: "OOP, Virtual Dispatch & Exceptions", items: ["C++ Virtual table resolves runtime overriding via base pointer", "Virtual Destructor prevents partial destruction leaks", "Java HashMap O(1) avg vs TreeMap O(log n)", "Checked exceptions (IOException) vs Unchecked (RuntimeException)"] },
  { code: "CSE101 / INT108 / CSE326", title: "C Pointers, Python & Web Event Loop", items: ["C: malloc uninitialized, calloc zero-filled, always free once", "Python: list/dict/set mutable; tuple/str/frozenset immutable", "Web Loop: Call Stack → Microtasks (Promises) → Macrotasks (Timers)"] },
 ];

 const DEFAULT_EXAMS = [
  { id: "ex-mte", title: "Mid-Term Examination (MTE)", code: "ALL", date: "2027-03-10", weightage: "20% · Units 1–3" },
  { id: "ex-ete", title: "End-Term Examination (ETE)", code: "ALL", date: "2027-05-12", weightage: "50% · Units 1–6" },
  { id: "ex-lab", title: "Practical & Viva Assessment", code: "CSE205", date: "2027-04-28", weightage: "Live Trace & Coding" },
 ];

 let remoteQuestions = [];
 let examDates = DEFAULT_EXAMS;
 let simTimer = null;

 function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
 }

 function daysLeft(dateStr) {
  const t = Date.parse(dateStr);
  if (Number.isNaN(t)) return "Upcoming";
  const d = Math.ceil((t - Date.now()) / 86400000);
  if (d < 0) return "Completed";
  if (d === 0) return "Today!";
  return d + " days left";
 }

 function stopTimer() {
  if (simTimer) {
   clearInterval(simTimer);
   simTimer = null;
  }
 }

 async function loadBank() {
  try {
   const [qRes, sRes] = await Promise.all([
    window.TraceLabAPI?.request("/api/v1/quizzes").catch(() => null),
    window.TraceLabAPI?.getSettings().catch(() => null),
   ]);
   if (Array.isArray(qRes?.questions)) remoteQuestions = qRes.questions;
   if (Array.isArray(sRes?.examDates) && sRes.examDates.length) examDates = sRes.examDates;
  } catch {}
 }

 async function openExamCenter(initialTab = "schedule") {
  stopTimer();
  if (typeof window.__tracelabEnterStudioMode === "function") {
   window.__tracelabEnterStudioMode("exam", "EXAM CENTER · MOCK TESTS & CHEAT SHEETS", "Exam Center & Readiness", "Timed mock exams, score analytics, countdowns, and rapid cheat sheets.");
  }
  await loadBank();

  const host = document.getElementById("content");
  if (!host) return;

  let activeTab = initialTab;
  let simState = null;

  async function render() {
   stopTimer();
   const allQs = [...remoteQuestions, ...BUILTIN_QUESTIONS];
   const examCardsHtml = examDates
    .map(
     (ex) =>
      `<div class="tl-exam-card">` +
      `<span class="tl-exam-countdown">${esc(daysLeft(ex.date))}</span>` +
      `<h3 style="margin:4px 0 0">${esc(ex.title)}</h3>` +
      `<small class="muted">${esc(ex.code)} · ${esc(ex.date)} · ${esc(ex.weightage || "")}</small>` +
      `<button type="button" class="tl-secondary-btn" data-start-mock="${esc(ex.code || "ALL")}" style="margin-top:8px">Launch Mock Test →</button>` +
      `</div>`
    )
    .join("");

   let tabBody = "";
   if (activeTab === "schedule") {
    let lbHtml = '<div class="muted" style="font-size:12.5px">Loading leaderboard…</div>';
    tabBody =
     `<div class="tl-exam-cards">${examCardsHtml}</div>` +
     `<div class="card" style="margin-top:4px">` +
     `<h3>Top Scholars Leaderboard (D1 XP)</h3>` +
     `<div id="tlExamLeaderboard">${lbHtml}</div>` +
     `</div>`;
   } else if (activeTab === "simulator") {
    if (!simState) {
     tabBody =
      `<div class="card">` +
      `<h3>Configure Timed Exam Simulator</h3>` +
      `<p class="muted">Mix questions from all 7 CSE courses or target one exam subject. Submitting awards XP directly to your TraceLab profile.</p>` +
      `<div class="row" style="margin-top:12px">` +
      `<select id="exSubSelect"><option value="ALL">All 7 Subjects (Mixed MTE/ETE)</option><option value="CSE205">CSE205 · Data Structures & Algorithms</option><option value="CSE202">CSE202 · OOP C++</option><option value="CSE310">CSE310 · Java</option><option value="CSE326">CSE326 · Internet Programming</option><option value="INT108">INT108 · Python</option><option value="INT306">INT306 · DBMS</option><option value="CSE101">CSE101 · C Programming</option></select>` +
      `<select id="exCountSelect"><option value="5">Quick Drill · 5 Questions (5m)</option><option value="10" selected>MTE Simulator · 10 Questions (12m)</option><option value="20">ETE Full Mock · Up to 20 Questions (22m)</option></select>` +
      `<button type="button" id="exStartSimBtn" class="primary">Start Timed Exam →</button>` +
      `</div></div>`;
    } else if (simState.finished) {
     const score = simState.questions.reduce((acc, q, idx) => acc + (simState.answers[idx] === q.correctIndex ? 1 : 0), 0);
     const pct = Math.round((score / simState.questions.length) * 100);
     const reviewHtml = simState.questions
      .map((q, idx) => {
       const chosen = simState.answers[idx];
       const ok = chosen === q.correctIndex;
       return (
        `<div class="card">` +
        `<div class="row" style="justify-content:space-between"><b>Q${idx + 1}. [${esc(q.subjectCode)}] ${esc(q.question)}</b><span class="pill" style="background:${ok ? "rgba(22,163,74,.14)" : "rgba(220,38,38,.12)"};color:${ok ? "var(--green)" : "var(--red)"}">${ok ? "✓ Correct (+10 XP)" : "✗ Missed"}</span></div>` +
        `<p style="margin:8px 0 4px"><b>Your Answer:</b> ${chosen !== undefined ? esc(q.options[chosen]) : "Unanswered"} · <b>Correct Answer:</b> ${esc(q.options[q.correctIndex])}</p>` +
        `<p class="muted" style="margin:0;font-size:13px">${esc(q.explanation || "")}</p>` +
        `</div>`
       );
      })
      .join("");
     tabBody =
      `<div class="tl-studio-hero"><div><span class="pill">EXAM SUBMITTED</span><h1>Score: ${score} / ${simState.questions.length} (${pct}%)</h1><p class="muted" style="margin:0">${simState.xpMessage}</p></div><button type="button" id="exResetSimBtn" class="primary">Take Another Exam</button></div>` +
      reviewHtml;
    } else {
     const q = simState.questions[simState.index];
     const paletteHtml = simState.questions
      .map(
       (_, idx) =>
        `<button type="button" data-q-jump="${idx}" class="${simState.answers[idx] !== undefined ? "is-answered" : ""} ${idx === simState.index ? "is-current" : ""}">${idx + 1}</button>`
      )
      .join("");
     const optsHtml = q.options
      .map(
       (opt, oi) =>
        `<button type="button" class="tl-quiz-opt ${simState.answers[simState.index] === oi ? "is-selected" : ""}" data-q-opt="${oi}"><span>${String.fromCharCode(65 + oi)}.</span><span>${esc(opt)}</span></button>`
      )
      .join("");
     const mm = String(Math.floor(simState.secondsLeft / 60)).padStart(2, "0");
     const ss = String(simState.secondsLeft % 60).padStart(2, "0");
     tabBody =
      `<div class="tl-quiz-stage">` +
      `<div class="card">` +
      `<div class="row" style="justify-content:space-between"><span class="pill">${esc(q.subjectCode)} · Question ${simState.index + 1}/${simState.questions.length}</span><strong id="exSimClock" style="font-family:var(--font-mono);font-size:16px">⏱ ${mm}:${ss}</strong></div>` +
      `<h3 style="margin:14px 0 6px">${esc(q.question)}</h3>` +
      `<div class="tl-quiz-options">${optsHtml}</div>` +
      `<div class="row" style="margin-top:16px;justify-content:space-between">` +
      `<button type="button" id="exPrevQBtn" ${simState.index === 0 ? "disabled" : ""}>← Previous</button>` +
      `<div class="row">` +
      (simState.index < simState.questions.length - 1
       ? `<button type="button" id="exNextQBtn" class="primary">Save &amp; Next →</button>`
       : `<button type="button" id="exFinishBtn" class="primary">Submit Exam ✓</button>`) +
      `</div></div></div>` +
      `<div class="card"><h3 style="margin-top:0">Question Palette</h3><div class="tl-quiz-palette">${paletteHtml}</div><button type="button" id="exSubmitNowBtn" class="primary" style="width:100%;margin-top:14px">Finish &amp; Grade Exam</button></div>` +
      `</div>`;
    }
   } else {
    const sheetsHtml = CHEAT_SHEETS.map(
     (s) =>
      `<div class="card"><span class="pill">${esc(s.code)}</span><h3 style="margin-top:8px">${esc(s.title)}</h3><ul class="study-list">${s.items
       .map((i) => `<li>${esc(i)}</li>`)
       .join("")}</ul></div>`
    ).join("");
    tabBody =
     `<div class="row" style="justify-content:flex-end;margin-bottom:8px"><button type="button" onclick="window.print()">⎙ Print Cheat Sheet</button></div>` +
     `<div class="grid">${sheetsHtml}</div>`;
   }

   host.innerHTML =
    `<section class="tl-studio-shell">` +
    `<div class="tl-studio-hero"><div><span class="tl-section-kicker">EXAM PREPARATION SUITE</span><h1>Exam Center &amp; Timed Mocks</h1><p class="muted" style="margin:0">MCQ bank: ${allQs.length} questions across 7 courses. Earn XP for every timed mock you complete.</p></div>` +
    `<div class="row"><button type="button" id="exBackHomeBtn">⌂ Overview</button></div></div>` +
    `<nav class="tabs" style="margin-bottom:0">` +
    `<button type="button" class="tab ${activeTab === "schedule" ? "active" : ""}" data-ex-tab="schedule">Countdown &amp; Leaderboard</button>` +
    `<button type="button" class="tab ${activeTab === "simulator" ? "active" : ""}" data-ex-tab="simulator">Timed Exam &amp; MCQ Quiz</button>` +
    `<button type="button" class="tab ${activeTab === "cheatsheet" ? "active" : ""}" data-ex-tab="cheatsheet">Rapid Formula Sheets</button>` +
    `</nav>` +
    tabBody +
    `</section>`;

   wireEvents(allQs);

   if (activeTab === "schedule") {
    const lbEl = document.getElementById("tlExamLeaderboard");
    window.TraceLabAPI?.request("/api/v1/leaderboard")
     .then((res) => {
      const list = res?.leaderboard || [];
      if (!lbEl) return;
      if (!list.length) {
       lbEl.innerHTML = '<p class="muted" style="margin:0">Sign in &amp; finish quizzes or daily check-ins to claim #1 on the D1 leaderboard!</p>';
       return;
      }
      lbEl.innerHTML =
       `<table class="tl-admin-table"><thead><tr><th>#</th><th>Scholar</th><th>XP Points</th><th>Streak</th></tr></thead><tbody>` +
       list.map((r, i) => `<tr><td><b>#${i + 1}</b></td><td>${esc(r.full_name || "Scholar")}</td><td><strong>${Number(r.points || 0)}</strong></td><td>${Number(r.streak_days || 0)}d</td></tr>`).join("") +
       `</tbody></table>`;
     })
     .catch(() => {
      if (lbEl) lbEl.innerHTML = '<p class="muted" style="margin:0">Leaderboard updates automatically once signed in on Cloudflare Workers.</p>';
     });
   }

   if (activeTab === "simulator" && simState && !simState.finished) {
    simTimer = setInterval(() => {
     if (!simState || simState.finished) {
      stopTimer();
      return;
     }
     if (simState.secondsLeft > 0) {
      simState.secondsLeft--;
      const ck = document.getElementById("exSimClock");
      if (ck) {
       const mm = String(Math.floor(simState.secondsLeft / 60)).padStart(2, "0");
       const ss = String(simState.secondsLeft % 60).padStart(2, "0");
       ck.textContent = `⏱ ${mm}:${ss}`;
      }
     } else {
      finishExam();
     }
    }, 1000);
   }
  }

  async function finishExam() {
   stopTimer();
   if (!simState || simState.finished) return;
   simState.finished = true;
   const score = simState.questions.reduce((acc, q, idx) => acc + (simState.answers[idx] === q.correctIndex ? 1 : 0), 0);
   const earned = score * 10;
   simState.xpMessage = `You earned +${earned} XP!`;
   try {
    const res = await window.TraceLabAPI?.apiFetch("/api/v1/quizzes/attempt", {
     method: "POST",
     body: JSON.stringify({ subjectCode: simState.subjectCode, score, total: simState.questions.length, pointsEarned: earned }),
    });
    if (res?.ok) {
     simState.xpMessage = `+${res.pointsEarned} XP saved to your profile (Total: ${res.totalPoints} pts)!`;
     window.TraceLabAPI?.bootstrap?.();
    }
   } catch {
    simState.xpMessage = `Score: ${score}/${simState.questions.length}. Sign in to bank your +${earned} XP to your cloud profile!`;
   }
   render();
  }

  function startSimulation(subjectCode, count) {
   const pool = subjectCode === "ALL" ? [...remoteQuestions, ...BUILTIN_QUESTIONS] : [...remoteQuestions, ...BUILTIN_QUESTIONS].filter((q) => q.subjectCode === subjectCode);
   const shuffled = pool.slice().sort(() => Math.random() - 0.5).slice(0, Math.min(count, pool.length));
   if (!shuffled.length) return;
   simState = {
    subjectCode,
    questions: shuffled,
    answers: {},
    index: 0,
    secondsLeft: shuffled.length * 75,
    finished: false,
    xpMessage: "",
   };
   activeTab = "simulator";
   render();
  }

  function wireEvents() {
   document.getElementById("exBackHomeBtn")?.addEventListener("click", () => window.__tracelabGoHome?.());
   document.querySelectorAll("[data-ex-tab]").forEach((b) =>
    b.addEventListener("click", () => {
     activeTab = b.dataset.exTab;
     render();
    })
   );
   document.querySelectorAll("[data-start-mock]").forEach((b) =>
    b.addEventListener("click", () => startSimulation(b.dataset.startMock || "ALL", 10))
   );
   document.getElementById("exStartSimBtn")?.addEventListener("click", () => {
    const sub = document.getElementById("exSubSelect")?.value || "ALL";
    const cnt = Number(document.getElementById("exCountSelect")?.value) || 10;
    startSimulation(sub, cnt);
   });
   document.getElementById("exResetSimBtn")?.addEventListener("click", () => {
    simState = null;
    render();
   });
   document.querySelectorAll("[data-q-opt]").forEach((b) =>
    b.addEventListener("click", () => {
     simState.answers[simState.index] = Number(b.dataset.qOpt);
     render();
    })
   );
   document.querySelectorAll("[data-q-jump]").forEach((b) =>
    b.addEventListener("click", () => {
     simState.index = Number(b.dataset.qJump);
     render();
    })
   );
   document.getElementById("exPrevQBtn")?.addEventListener("click", () => {
    if (simState.index > 0) { simState.index--; render(); }
   });
   document.getElementById("exNextQBtn")?.addEventListener("click", () => {
    if (simState.index < simState.questions.length - 1) { simState.index++; render(); }
   });
   document.getElementById("exFinishBtn")?.addEventListener("click", finishExam);
   document.getElementById("exSubmitNowBtn")?.addEventListener("click", finishExam);
  }

  render();
 }

 window.TraceLabExamCenter = { open: openExamCenter, stop: stopTimer };
})();
