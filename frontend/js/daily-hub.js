(() => {
 "use strict";

 const DAILY_PROBLEMS = [
  { id: "dp-kadane", title: "Maximum Subarray Sum (Kadane's Algorithm)", subjectCode: "CSE205", difficulty: "Medium", points: 30, statement: "Given an integer array nums[], find the contiguous subarray (containing at least one number) which has the largest sum and return its sum in O(n) time.", sampleIO: "Input: [-2, 1, -3, 4, -1, 2, 1, -5, 4]\nOutput: 6  (subarray [4, -1, 2, 1])", hints: ["Track currentSum = max(x, currentSum + x) at each index.", "Update bestSum = max(bestSum, currentSum)."], starterCode: "#include <iostream>\n#include <vector>\nusing namespace std;\n\nint maxSubArray(vector<int>& nums) {\n    int cur = nums[0], best = nums[0];\n    for (size_t i = 1; i < nums.size(); ++i) {\n        cur = max(nums[i], cur + nums[i]);\n        best = max(best, cur);\n    }\n    return best;\n}\n\nint main() {\n    vector<int> a = {-2,1,-3,4,-1,2,1,-5,4};\n    cout << maxSubArray(a) << endl;\n}" },
  { id: "dp-twosum", title: "Two Sum in O(n) Time", subjectCode: "CSE205", difficulty: "Easy", points: 30, statement: "Given an array of integers nums and an integer target, return indices of the two numbers such that they add up to target using a hash map.", sampleIO: "Input: nums = [2, 7, 11, 15], target = 9\nOutput: [0, 1]", hints: ["Store value -> index while scanning left to right.", "Check if (target - nums[i]) already exists."], starterCode: "def two_sum(nums, target):\n    seen = {}\n    for i, x in enumerate(nums):\n        if target - x in seen:\n            return [seen[target - x], i]\n        seen[x] = i\n    return []\n\nprint(two_sum([2, 7, 11, 15], 9))" },
  { id: "dp-parens", title: "Balanced Brackets Validator", subjectCode: "CSE205", difficulty: "Easy", points: 30, statement: "Determine whether an input string containing only '(', ')', '{', '}', '[' and ']' has valid, properly nested closing brackets.", sampleIO: "Input: '({[]})'\nOutput: true", hints: ["Push expected closing bracket (or opening bracket) onto a stack.", "Pop and compare when encountering any closing bracket."], starterCode: "#include <iostream>\n#include <stack>\nusing namespace std;\n\nbool isValid(string s) {\n    stack<char> st;\n    for (char c : s) {\n        if (c == '(') st.push(')');\n        else if (c == '{') st.push('}');\n        else if (c == '[') st.push(']');\n        else {\n            if (st.empty() || st.top() != c) return false;\n            st.pop();\n        }\n    }\n    return st.empty();\n}\nint main() { cout << (isValid(\"({[]})\") ? \"true\" : \"false\") << endl; }" },
  { id: "dp-cycle", title: "Detect Cycle in Linked List (O(1) Space)", subjectCode: "CSE205", difficulty: "Medium", points: 30, statement: "Given the head of a singly linked list, determine if the linked list contains a cycle using constant O(1) extra memory.", sampleIO: "Input: 3 -> 2 -> 0 -> -4 -> (back to 2)\nOutput: true", hints: ["Use Floyd's slow (1 step) and fast (2 steps) pointers.", "If fast catches slow, a cycle exists."], starterCode: "// Floyd's Cycle Detection pseudocode\nbool hasCycle(Node* head) {\n    Node *slow = head, *fast = head;\n    while (fast && fast->next) {\n        slow = slow->next;\n        fast = fast->next->next;\n        if (slow == fast) return true;\n    }\n    return false;\n}" },
 ];

 const DAILY_GEMS = [
  { id: "gem-xor", title: "XOR Cancellation Trick", category: "Bit Manipulation", points: 15, summary: "Since a ^ a = 0 and a ^ 0 = a, XORing every element in an array finds the single non-duplicated integer in O(n) time and O(1) space without sorting or hashing.", codeSnippet: "int singleNumber(vector<int>& a){ int x=0; for(int v:a) x^=v; return x; }" },
  { id: "gem-mono", title: "Monotonic Stack for Next Greater Element", category: "Stacks · O(n)", points: 15, summary: "Maintain indices in decreasing value order. Every element is pushed once and popped at most once, turning an O(n²) brute-force loop into amortized O(n).", codeSnippet: "while(!st.empty() && a[i] > a[st.top()]) { ans[st.top()] = a[i]; st.pop(); }" },
  { id: "gem-sql-win", title: "SQL Window RANK() Without Collapsing Rows", category: "DBMS · SQL", points: 15, summary: "Unlike GROUP BY, window functions (`OVER (PARTITION BY dept ORDER BY salary DESC)`) keep individual student/employee rows intact while computing top-N rankings.", codeSnippet: "SELECT name, dept, DENSE_RANK() OVER (PARTITION BY dept ORDER BY score DESC) AS rnk FROM marks;" },
  { id: "gem-vtable", title: "Why Base Destructors Need `virtual` in C++", category: "OOP Internals", points: 15, summary: "Deleting a Derived instance through a Base* calls Base::~Base() ONLY unless Base declares `virtual ~Base() = default;`, leaking derived heap buffers otherwise.", codeSnippet: "struct Base { virtual ~Base() = default; }; // ensures Derived::~Derived() runs first" },
 ];

 const INTERVIEW_BANK = [
  { id: "iq-1", subject: "CSE205", company: "Amazon / Google", diff: "Medium", q: "Why is QuickSort often faster in practice than MergeSort even though both average O(n log n)?", a: "QuickSort operates in-place with superior CPU cache locality (sequential partitions in L1/L2 cache) and avoids allocating an O(n) auxiliary merge buffer, keeping constant factors tiny.", probe: "Follow-up: When would you still choose MergeSort? (When stability is required or sorting linked lists / external disk files.)" },
  { id: "iq-2", subject: "CSE205", company: "Microsoft", diff: "Medium", q: "How do you implement an LRU Cache with O(1) get and put?", a: "Combine a Hash Map (key → doubly linked list node) with a Doubly Linked List ordered from Most Recently Used (head) to Least Recently Used (tail).", probe: "Follow-up: How do you handle eviction when capacity is full? (Remove tail.prev and erase its key from the map.)" },
  { id: "iq-3", subject: "INT306", company: "Flipkart / Oracle", diff: "Medium", q: "Explain the difference between 3NF and BCNF with an example.", a: "3NF allows functional dependency X → Y if X is a superkey OR Y is a prime attribute. BCNF strictly requires X to be a superkey for EVERY non-trivial FD X → Y.", probe: "Follow-up: Can BCNF always preserve every functional dependency? (No — sometimes 3NF is chosen to preserve dependencies.)" },
  { id: "iq-4", subject: "CSE202", company: "Adobe / Nvidia", diff: "Easy", q: "What happens inside memory when a derived object is passed by value to a base parameter?", a: "Object slicing occurs: only the Base portion is copied into the parameter's stack frame, stripping Derived fields and resetting the vptr to Base's vtable.", probe: "Follow-up: How do you prevent slicing? (Pass by const Base& reference or pointer.)" },
  { id: "iq-5", subject: "CSE310", company: "TCS / Infosys / Atlassian", diff: "Easy", q: "Why must you override `hashCode()` whenever you override `equals()` in Java?", a: "HashMap/HashSet buckets are indexed by `hashCode()`. Two equal objects with different hash codes land in different buckets, breaking lookup contracts.", probe: "Follow-up: What changed in Java 8 HashMap bucket collisions? (Buckets >= 8 nodes convert to balanced Red-Black Trees.)" },
  { id: "iq-6", subject: "INT108", company: "Startup / Data Science", diff: "Easy", q: "Explain Python's GIL (Global Interpreter Lock) and when multiprocessing beats threading.", a: "CPython's GIL allows only one thread to execute Python bytecode at a time per process. Use threading/asyncio for I/O-bound tasks (network/disk) and `multiprocessing` for CPU-bound math.", probe: "Follow-up: Do NumPy C extensions release the GIL? (Yes, heavy C loops release it.)" },
  { id: "iq-7", subject: "CSE326", company: "Frontend / Razorpay", diff: "Medium", q: "Explain Debouncing vs Throttling in browser event handlers.", a: "Debouncing waits until activity stops for N ms (ideal for search inputs); Throttling guarantees execution at most once every N ms (ideal for scroll/resize handlers).", probe: "Follow-up: Which Event Loop queue handles timers vs Promises? (Microtask queue drains before Macrotask queue.)" },
  { id: "iq-8", subject: "CSE101", company: "Embedded / Qualcomm", diff: "Medium", q: "What causes a dangling pointer vs a memory leak in C?", a: "A dangling pointer still points to memory after `free()` returns it (use-after-free bug). A memory leak drops all pointers to `malloc()` memory without freeing it.", probe: "Follow-up: How to guard against dangling pointers? (Set `ptr = NULL` immediately after `free(ptr)`.)" },
 ];

 const PRACTICED_KEY = "tracelab-interview-practiced-v1";
 let activeFilter = "ALL";

 function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
 }

 function dayIndex(arr) {
  const days = Math.floor(Date.now() / 86400000);
  return arr[days % arr.length];
 }

 function loadPracticed() {
  try { return new Set(JSON.parse(localStorage.getItem(PRACTICED_KEY) || "[]")); } catch { return new Set(); }
 }

 async function openDailyHub(initialTab = "daily") {
  if (typeof window.__tracelabEnterStudioMode === "function") {
   window.__tracelabEnterStudioMode(
    initialTab === "interview" ? "interview" : "daily",
    "DAILY HABITS · PROBLEM, GEMS & INTERVIEW PREP",
    "Daily Practice, Streaks & Interview Hub",
    "Daily check-in XP, algorithm problem of the day, daily CS gems, and top interview Q&As."
   );
  }

  let tab = initialTab;
  let checkinData = { checkedToday: false, streakDays: 0, points: 0, history: [] };
  let probData = { problem: dayIndex(DAILY_PROBLEMS), solved: false };
  let gemData = { gem: dayIndex(DAILY_GEMS), claimed: false, totalClaims: 0 };
  let feedback = "";

  async function refresh() {
   const [cRes, pRes, gRes] = await Promise.all([
    window.TraceLabAPI?.apiFetch("/api/v1/checkin").catch(() => null),
    window.TraceLabAPI?.apiFetch("/api/v1/daily-problem").catch(() => null),
    window.TraceLabAPI?.apiFetch("/api/v1/daily-gem").catch(() => null),
   ]);
   if (cRes && typeof cRes.points === "number") checkinData = cRes;
   if (pRes?.problem) probData = { problem: pRes.problem, solved: !!pRes.solved };
   else probData.solved = !!pRes?.solved;
   if (gRes?.gem) gemData = { gem: gRes.gem, claimed: !!gRes.claimed, totalClaims: Number(gRes.totalClaims || 0) };
   else gemData.claimed = !!gRes?.claimed;
  }

  function render() {
   const host = document.getElementById("content");
   if (!host) return;
   const practiced = loadPracticed();
   const p = probData.problem;
   const g = gemData.gem;

   const streakBoxes = Array.from({ length: 7 }, (_, i) => {
    const dayNum = i + 1;
    const bonus = Math.min(50, 15 + i * 5);
    const active = dayNum <= (checkinData.streakDays || 0);
    return `<div class="tl-elab-box" style="text-align:center;border-color:${active ? "var(--accent)" : "var(--line)"};background:${active ? "var(--accent-soft)" : "var(--glass-subtle)"}"><b>Day ${dayNum}</b><span>+${bonus} XP</span></div>`;
   }).join("");

   let body = "";
   if (tab === "daily") {
    body =
     `<div class="grid">` +
     `<div class="card">` +
     `<div class="row" style="justify-content:space-between"><span class="pill">🔥 DAILY CHECK-IN STREAK</span><strong>${checkinData.streakDays || 0} days · ⚡ ${checkinData.points || 0} pts</strong></div>` +
     `<h3 style="margin:10px 0 6px">Daily Check-In Rewards</h3>` +
     `<p class="muted" style="margin:0 0 12px">Check in every day to climb from +15 XP/day up to +50 XP/day.</p>` +
     `<div class="tl-elab-grid" style="grid-template-columns:repeat(auto-fit,minmax(78px,1fr))">${streakBoxes}</div>` +
     `<div class="row" style="margin-top:14px"><button type="button" id="dhCheckinBtn" class="primary" ${checkinData.checkedToday ? "disabled" : ""}>${checkinData.checkedToday ? "✓ Checked in today" : "Claim Daily Check-In (+XP)"}</button></div>` +
     `</div>` +
     `<div class="card">` +
     `<div class="row" style="justify-content:space-between"><span class="pill">💎 DAILY GEM · ${esc(g.category)}</span><strong>Collection: ${gemData.totalClaims} gems</strong></div>` +
     `<h3 style="margin:10px 0 6px">${esc(g.title)}</h3>` +
     `<p style="margin:0 0 10px;font-size:13.5px">${esc(g.summary)}</p>` +
     (g.codeSnippet || g.code_snippet ? `<pre style="font-size:11.5px;padding:10px">${esc(g.codeSnippet || g.code_snippet)}</pre>` : "") +
     `<div class="row" style="margin-top:10px"><button type="button" id="dhClaimGemBtn" class="primary" ${gemData.claimed ? "disabled" : ""}>${gemData.claimed ? "✓ Today's Gem Collected" : `Collect Gem (+${g.points || 15} XP)`}</button></div>` +
     `</div></div>` +
     `<div class="card">` +
     `<div class="row" style="justify-content:space-between"><span class="pill">⚡ DAILY PROBLEM · ${esc(p.subjectCode || p.subject_code || "CSE205")} · ${esc(p.difficulty || "Medium")}</span><strong>Reward: +${p.points || 30} XP</strong></div>` +
     `<h3 style="margin:10px 0 6px">${esc(p.title)}</h3>` +
     `<p style="margin:0 0 10px">${esc(p.statement)}</p>` +
     (p.sampleIO || p.sample_io_json ? `<pre style="font-size:12px;padding:11px">${esc(p.sampleIO || p.sample_io_json)}</pre>` : "") +
     `<label for="dhProblemCode" style="display:block;font-size:12px;font-weight:800;margin:12px 0 6px">Solution code</label>` +
     `<textarea id="dhProblemCode" rows="10" style="width:100%;font-family:var(--font-mono);font-size:12.5px" placeholder="Paste or write your solution here…">${esc(p.starterCode || p.starter_code || "")}</textarea>` +
     `<div class="row" style="margin-top:12px">` +
     `<button type="button" id="dhSolveInCompiler">⌘ Open Starter in Compiler + AI</button>` +
     `<button type="button" id="dhSubmitProbBtn" class="primary" ${probData.solved ? "disabled" : ""}>${probData.solved ? "✓ Solved Today" : "Mark Solved & Claim +30 XP"}</button>` +
     `</div></div>`;
   } else {
    const filtered = activeFilter === "ALL" ? INTERVIEW_BANK : INTERVIEW_BANK.filter((q) => q.subject === activeFilter);
    body =
     `<div class="row" style="margin-bottom:4px">` +
     ["ALL", "CSE205", "CSE202", "CSE310", "INT306", "INT108", "CSE326", "CSE101"]
      .map((c) => `<button type="button" data-iq-filter="${c}" class="tl-sem-pill ${activeFilter === c ? "is-active" : ""}">${c}</button>`)
      .join("") +
     `</div>` +
     filtered
      .map(
       (item) =>
        `<div class="card">` +
        `<div class="row" style="justify-content:space-between"><span class="pill">${esc(item.subject)} · ${esc(item.company)} · ${esc(item.diff)}</span>` +
        `<button type="button" data-iq-done="${item.id}" style="font-size:11.5px;padding:5px 10px">${practiced.has(item.id) ? "✓ Practiced" : "Mark Practiced"}</button></div>` +
        `<h3 style="margin:10px 0 8px">${esc(item.q)}</h3>` +
        `<details><summary style="cursor:pointer;font-weight:700;color:var(--accent-strong);font-size:13px">Reveal Model Answer &amp; Follow-up Probe</summary>` +
        `<p style="margin:8px 0 4px">${esc(item.a)}</p>` +
        `<p class="muted" style="margin:0;font-size:12.5px"><b>Interviewer Follow-up:</b> ${esc(item.probe)}</p>` +
        `</details></div>`
      )
      .join("");
   }

   host.innerHTML =
    `<section class="tl-studio-shell">` +
    `<div class="tl-studio-hero"><div><span class="tl-section-kicker">CONSISTENCY &amp; PLACEMENT STUDIO</span><h1>Daily Check-In, Problem, Gems &amp; Interview Bank</h1>${feedback ? `<p style="margin:4px 0 0;color:var(--green);font-weight:700">${esc(feedback)}</p>` : `<p class="muted" style="margin:0">Build an unstoppable daily streak while practicing high-yield placement questions.</p>`}</div>` +
    `<button type="button" id="dhHomeBtn">⌂ Overview</button></div>` +
    `<nav class="tabs" style="margin-bottom:0">` +
    `<button type="button" class="tab ${tab === "daily" ? "active" : ""}" data-dh-tab="daily">🔥 Daily Check-In, Gems &amp; Problem</button>` +
    `<button type="button" class="tab ${tab === "interview" ? "active" : ""}" data-dh-tab="interview">🎯 Interview Questions (${INTERVIEW_BANK.length})</button>` +
    `</nav>${body}</section>`;

   document.getElementById("dhHomeBtn")?.addEventListener("click", () => window.__tracelabGoHome?.());
   document.querySelectorAll("[data-dh-tab]").forEach((b) =>
    b.addEventListener("click", () => { tab = b.dataset.dhTab; render(); })
   );
   document.getElementById("dhCheckinBtn")?.addEventListener("click", async () => {
    if (!window.TraceLabAPI?.state?.authenticated) return window.TraceLabAccess?.showUpgrade?.();
    const res = await window.TraceLabAPI.apiFetch("/api/v1/checkin", { method: "POST" });
    feedback = res.alreadyCheckedIn ? "Already checked in today!" : `Daily check-in claimed: +${res.pointsEarned} XP (Streak: ${res.streakDays}d)!`;
    await refresh();
    window.TraceLabAPI?.bootstrap?.();
    render();
   });
   document.getElementById("dhClaimGemBtn")?.addEventListener("click", async () => {
    if (!window.TraceLabAPI?.state?.authenticated) return window.TraceLabAccess?.showUpgrade?.();
    const res = await window.TraceLabAPI.apiFetch("/api/v1/daily-gem/claim", {
     method: "POST",
     body: JSON.stringify({ gemId: g.id }),
    });
    feedback = res.alreadyClaimed ? "Gem already collected today!" : `Gem collected: +${res.pointsEarned} XP!`;
    await refresh();
    window.TraceLabAPI?.bootstrap?.();
    render();
   });
   document.getElementById("dhSolveInCompiler")?.addEventListener("click", () => {
    const codeStr = p.starterCode || p.starter_code || "";
    const lang = codeStr.includes("def ") ? "python" : "cpp";
    window.TraceLabCompilerAI?.open(codeStr, lang);
   });
   document.getElementById("dhSubmitProbBtn")?.addEventListener("click", async () => {
    if (!window.TraceLabAPI?.state?.authenticated) return window.TraceLabAccess?.showUpgrade?.();
    const code = document.getElementById("dhProblemCode")?.value || "";
    const starter = p.starterCode || p.starter_code || "";
    const language = starter.includes("def ") ? "python" : "cpp";
    const res = await window.TraceLabAPI.apiFetch("/api/v1/daily-problem/submit", {
     method: "POST",
     body: JSON.stringify({ problemId: p.id, language, code }),
    });
    if (res.passed === false) {
     const passedCount = (res.testResults || []).filter((result) => result.passed).length;
     feedback = `Hidden tests: ${passedCount}/${(res.testResults || []).length} passed.`;
    } else {
     feedback = res.alreadySolved ? "Already solved today!" : `Daily problem complete: +${res.pointsEarned} XP!`;
    }
    await refresh();
    window.TraceLabAPI?.bootstrap?.();
    render();
   });
   document.querySelectorAll("[data-iq-filter]").forEach((b) =>
    b.addEventListener("click", () => { activeFilter = b.dataset.iqFilter; render(); })
   );
   document.querySelectorAll("[data-iq-done]").forEach((b) =>
    b.addEventListener("click", () => {
     const set = loadPracticed();
     const id = b.dataset.iqDone;
     set.has(id) ? set.delete(id) : set.add(id);
     try { localStorage.setItem(PRACTICED_KEY, JSON.stringify([...set])); } catch {}
     render();
    })
   );
  }

  render();
  refresh().then(render);
 }

 window.TraceLabDailyHub = { open: openDailyHub };
})();
