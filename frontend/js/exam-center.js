(() => {
 "use strict";

 const BUILTIN_QUESTIONS = [];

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
    const plannerCards = examDates.map((ex) => {
     const days = Math.max(0, Math.ceil((Date.parse(ex.date) - Date.now()) / 86400000));
     const topics = ["Core definitions", "Worked examples", "PYQ-style dry runs", "Weak-topic revision", "Timed mock"];
     const plan = topics.map((topic, i) => `<li><b>Day ${i + 1}:</b> ${esc(topic)}${days ? ` · ${Math.max(1, days - i)} days left` : ""}</li>`).join("");
     return `<div class="card"><span class="pill">${esc(ex.title)}</span><h3 style="margin-top:8px">${days} days remaining</h3><ol class="study-list">${plan}</ol></div>`;
    }).join("");
    tabBody =
     `<div class="tl-exam-cards">${examCardsHtml}</div>` +
     `<div class="tl-home-units" style="grid-template-columns:repeat(auto-fit,minmax(260px,1fr))"><div class="card" style="grid-column:1/-1"><h3 style="margin-top:0">Daily Exam Plan</h3><p class="muted">A five-day preparation sprint generated from the next exam countdown.</p></div>${plannerCards}</div>` +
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
     const score = Number.isInteger(simState.score)
      ? simState.score
      : simState.questions.reduce((acc, q) => {
          const result = (simState.results || []).find((item) => item.questionId === q.id);
          return acc + (result?.correct ? 1 : 0);
        }, 0);
     const pct = Math.round((score / simState.questions.length) * 100);
     const reviewHtml = simState.questions
      .map((q, idx) => {
       const chosen = simState.answers[idx];
       const result = (simState.results || []).find((item) => item.questionId === q.id);
       const ok = !!result?.correct;
       return (
        `<div class="card">` +
        `<div class="row" style="justify-content:space-between"><b>Q${idx + 1}. [${esc(q.subjectCode)}] ${esc(q.question)}</b><span class="pill" style="background:${ok ? "rgba(22,163,74,.14)" : "rgba(220,38,38,.12)"};color:${ok ? "var(--green)" : "var(--red)"}">${ok ? "✓ Correct (+10 XP)" : "✗ Missed"}</span></div>` +
        `<p style="margin:8px 0 4px"><b>Your Answer:</b> ${chosen !== undefined ? esc(q.options[chosen]) : "Unanswered"} · <b>Correct Answer:</b> ${esc(result?.correctAnswer || "")}</p>` +
        `<p class="muted" style="margin:0;font-size:13px">${esc(result?.explanation || "")}</p>` +
        `</div>`
       );
      })
      .join("");
     tabBody =
      `<div class="tl-studio-hero"><div><span class="pill">EXAM SUBMITTED</span><h1>Score: ${score} / ${simState.questions.length} (${pct}%)</h1><p class="muted" style="margin:0">${simState.xpMessage}</p></div><button type="button" id="exResetSimBtn" class="primary">Take Another Exam</button></div>` +
      reviewHtml;
    } else if (activeTab === "revision") {
     tabBody =
      `<div class="card"><span class="pill">SPACED REVISION</span><h3 style="margin-top:8px">Weak-topic review queue</h3>` +
      `<p class="muted">Wrong answers return after 1, 3, 7, or 14 days until you answer them correctly.</p>` +
      `<div id="tlRevisionList" class="grid">Loading revision questions…</div></div>`;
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
    `<button type="button" class="tab ${activeTab === "revision" ? "active" : ""}" data-ex-tab="revision">Weak Topics</button>` +
    `<button type="button" class="tab ${activeTab === "cheatsheet" ? "active" : ""}" data-ex-tab="cheatsheet">Rapid Formula Sheets</button>` +
    `</nav>` +
    tabBody +
    `</section>`;

   wireEvents(allQs);

   if (activeTab === "revision") {
    const revisionEl = document.getElementById("tlRevisionList");
    window.TraceLabAPI?.apiFetch("/api/v1/quizzes/revision")
     .then((res) => {
      const list = res?.questions || [];
      if (!revisionEl) return;
      revisionEl.innerHTML = list.length
       ? list.map((q, i) => `<div class="card"><span class="pill">${esc(q.subjectCode)} · Missed ${q.wrongCount}x</span><h3 style="margin-top:8px">${esc(q.question)}</h3><div class="tl-quiz-options">${q.options.map((opt, oi) => `<button type="button" class="tl-quiz-opt" data-revision-answer="${i}-${oi}"><span>${String.fromCharCode(65 + oi)}.</span><span>${esc(opt)}</span></button>`).join("")}</div></div>`).join("")
       : '<p class="muted">No weak questions are due. Keep practicing!</p>';
      revisionEl.querySelectorAll("[data-revision-answer]").forEach((button) => {
       button.addEventListener("click", async () => {
        const [questionIndex, selectedIndex] = button.dataset.revisionAnswer.split("-").map(Number);
        const question = list[questionIndex];
        const card = button.closest(".card");
        if (!question || !Number.isInteger(selectedIndex) || !card) return;
        const answerButtons = card.querySelectorAll("[data-revision-answer]");
        answerButtons.forEach((answerButton) => { answerButton.disabled = true; });
        try {
         const response = await window.TraceLabAPI?.apiFetch("/api/v1/quizzes/attempt", {
          method: "POST",
          body: JSON.stringify({
           subjectCode: question.subjectCode,
           answers: [{ questionId: question.id, selectedIndex }],
          }),
         });
         const result = response?.results?.[0];
         if (!result) throw new Error("The server did not return a graded answer.");
         const correctButton = card.querySelector(`[data-revision-answer="${questionIndex}-${result.correctIndex}"]`);
         correctButton?.classList.add("is-correct");
         if (!result.correct) button.classList.add("is-wrong");
         const feedback = document.createElement("p");
         feedback.className = "muted";
         feedback.dataset.revisionFeedback = "";
         feedback.setAttribute("aria-live", "polite");
         feedback.style.marginTop = "12px";
         feedback.textContent = result.correct
          ? `Correct — mastered.${Number(response.pointsEarned) > 0 ? ` +${Number(response.pointsEarned)} XP.` : ""}`
          : `Not quite. Correct answer: ${result.correctAnswer || "unavailable"}${result.explanation ? ` — ${result.explanation}` : ""}`;
         card.append(feedback);
         window.TraceLabAPI?.bootstrap?.();
        } catch (error) {
         answerButtons.forEach((answerButton) => { answerButton.disabled = false; });
         let feedback = card.querySelector("[data-revision-feedback]");
         if (!feedback) {
          feedback = document.createElement("p");
          feedback.className = "muted";
          feedback.dataset.revisionFeedback = "";
          feedback.setAttribute("aria-live", "polite");
          card.append(feedback);
         }
         feedback.textContent = `Could not submit your answer: ${error?.message || "server unavailable"}`;
        }
       });
      });
     })
     .catch(() => {
      if (revisionEl) revisionEl.innerHTML = '<p class="muted">Sign in to load your weak-topic revision queue.</p>';
     });
   }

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
  simState.xpMessage = "Grading exam on the server…";
   try {
   const answers = simState.questions.map((q, idx) => ({
    questionId: q.id,
    selectedIndex: simState.answers[idx],
   })).filter((answer) => Number.isInteger(answer.selectedIndex));
    const res = await window.TraceLabAPI?.apiFetch("/api/v1/quizzes/attempt", {
     method: "POST",
    body: JSON.stringify({ subjectCode: simState.subjectCode, answers }),
    });
    if (res?.ok) {
    simState.score = res.score;
    simState.results = res.results || [];
     simState.xpMessage = `+${res.pointsEarned} XP saved to your profile (Total: ${res.totalPoints} pts)!`;
     window.TraceLabAPI?.bootstrap?.();
    }
   } catch {
     simState.xpMessage = "Could not grade this exam on the server. Please try again.";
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
