(function () {
 "use strict";

 const api = window.__tracelabAppApi;
 if (!api) return;

 const nav = document.getElementById("tracelab-mobile-app-nav");
 const backBtn = document.getElementById("tlMobileBackBtn");
 const brandIcon = document.getElementById("tlMobileBrandIcon");
 const titleEl = document.getElementById("tlMobileTitle");
 const subEl = document.getElementById("tlMobileSub");
 const timerPill = document.getElementById("tlMobileTimerPill");
 const themeBtn = document.getElementById("tlMobileThemeBtn");
 if (!nav) return;

 const SUBJECT_META = {
  CSE205: { tag: "DSA", full: "Data Structures & Algorithms" },
  CSE202: { tag: "C++ OOP", full: "Object Oriented Programming" },
  CSE310: { tag: "Java", full: "Programming in Java" },
  CSE326: { tag: "Web & JS", full: "Internet Programming" },
  INT108: { tag: "Python", full: "Python Programming" },
  INT306: { tag: "DBMS", full: "Database Management Systems" },
  CSE101: { tag: "C Prog", full: "Computer Programming" },
 };

 const VIZ_KEYWORDS = /sort|search|array|bubble|insertion|selection|merge|quick|heap|stack|queue|deque|linked|list|tree|bst|inorder|preorder|postorder|bfs|dfs|dijkstra|bellman|floyd|hash|probing|recursion|hanoi|pointer|loop|sql|join|normalization|er|flexbox|grid|dom|class|inheritance|polymorphism/i;

 const state = {
  tab: "home",        // "home" | "courses" | "studio" | "notes"
  inLesson: false,
  returnTab: "courses",
  studioMode: "visualizer", // "visualizer" | "flow" | "labs"
  noteCode: api.getActiveCode() || "ALL",
  courseSearch: "",
  searchScope: "course", // "course" | "all"
  expandedUnits: new Set([0]),
  studioFilter: "",
 };

 const esc = api.escapeHtml;

 function syncThemeButton() {
  if (!themeBtn) return;
  const dark = document.body.dataset.theme === "dark";
  themeBtn.textContent = dark ? "☀" : "☾";
  themeBtn.setAttribute("aria-label", dark ? "Switch to light mode" : "Switch to dark mode");
 }

 function syncTimerPill() {
  if (!timerPill || !api.focus) return;
  const f = api.focus.getState();
  const isDirty = f.running || f.seconds !== f.preset * 60;
  timerPill.hidden = !isDirty && state.tab === "notes" && !state.inLesson;
  if (!isDirty && !(state.inLesson || state.tab !== "notes")) {
   timerPill.hidden = true;
  } else if (isDirty) {
   timerPill.hidden = false;
  } else {
   timerPill.hidden = true;
  }
  timerPill.classList.toggle("is-running", f.running);
  timerPill.textContent = (f.running ? "⏱ " : "⏸ ") + api.fmtTimer(f.seconds);
 }

 function syncDockAndBody() {
  document.body.classList.toggle("tl-in-lesson", state.inLesson);
  document.body.classList.remove("mobile-map-open");
  const navTabs = ["today", "path", "jump"];
  const activeTab = ["home", "studio", "notes", "progress"].includes(state.tab) ? "today" : state.tab === "courses" ? "path" : "";
  nav.dataset.activeTab = state.inLesson ? "lesson" : activeTab;
  nav.style.setProperty("--nav-index", String(Math.max(0, navTabs.indexOf(activeTab))));
  document.body.dataset.mobileTab = state.inLesson ? "lesson" : (activeTab || state.tab);
  nav.querySelectorAll("[data-tab]").forEach((btn) => {
   const active = !state.inLesson && btn.dataset.tab === state.tab;
   btn.classList.toggle("is-active", active);
   if (active) btn.setAttribute("aria-current", "page");
   else btn.removeAttribute("aria-current");
  });
  syncThemeButton();
  syncTimerPill();
 }

 function setTopbar(title, sub, showBack) {
  if (titleEl) titleEl.textContent = title;
  if (subEl) subEl.textContent = sub;
  if (backBtn) backBtn.hidden = !showBack;
  if (brandIcon) brandIcon.hidden = !!showBack;
 }

 function syncLessonTopbar() {
  const cur = api.getCur();
  const code = api.getActiveCode();
  const unitIdx = cur && Number.isInteger(cur.i) ? cur.i + 1 : 1;
  setTopbar(
   cur ? cur.name : "Lesson",
   code + " · Unit " + unitIdx + " · " + (SUBJECT_META[code]?.tag || ""),
   true
  );
  syncTimerPill();
 }

 function openLessonFrom(sourceTab, code, i, j, targetTab) {
  state.returnTab = sourceTab || state.tab || "courses";
  state.inLesson = true;
  api.openLesson(code, i, j, targetTab || "Learn");
  syncDockAndBody();
  syncLessonTopbar();
 }

 function exitLessonTo(targetTab) {
  state.inLesson = false;
  const dest = targetTab || state.returnTab || "home";
  renderScreen(dest);
 }

 function renderHome() {
  const host = api.ensureContentHost();
  if (!host) return;
  api.enterShellMode("home");
  setTopbar("TraceLab", "7 CSE Subjects · Offline Studio", false);

  const resume = api.getResumeTarget();
  const activeCode = api.getActiveCode();
  const activeProg = api.savedProgressFor(activeCode, api.getUnits());

  const resumeCode = resume ? resume.code : activeCode;
  const resumeI = resume ? resume.i : 0;
  const resumeJ = resume ? resume.j : 0;
  const resumeTitle = resume ? resume.name : "Basic concepts and notations";
  const resumeUnit = "Unit " + (resumeI + 1);

  const pins = api.getBookmarks() || [];
  const pinsHtml = pins.length
   ? pins
      .map(
       (p, idx) =>
        `<button type="button" class="m-pin-chip" data-pin-idx="${idx}"><span>★ ${esc(p.code)}</span><b>${esc(p.name)}</b></button>`
      )
      .join("")
   : `<div class="m-empty-inline">Pin any lesson with <b>☆ Pin</b> inside the lesson screen to keep tough exam topics one tap away.</div>`;

  let allDone = 0;
  let allTotal = 0;
  const courseTiles = api.catalog
   .map(([sc, st, getU]) => {
    const uList = getU();
    const prog = api.savedProgressFor(sc, uList);
    allDone += prog.count;
    allTotal += prog.total;
    const isCurrent = sc === activeCode;
    return `
     <button type="button" class="tl-subject-card ${isCurrent ? "is-current" : ""}" data-home-course="${sc}">
      <div class="tl-subject-card-top">
       <strong>${esc(sc)}</strong>
       <span>${prog.pct}%</span>
      </div>
      <b>${esc(st)}</b>
      <small>${uList.length} units · ${prog.count}/${prog.total} topics</small>
     </button>`;
   })
   .join("");

  const f = api.focus.getState();
  const topicCount = api.allTopicIndex().length;
  const activeUnits = api.getUnits();
  const activeDone = api.getDoneSet();
  const nextTopics = activeUnits.flatMap((u, i) => u[1].map((name, j) => ({ code: activeCode, i, j, name }))).filter((t) => !activeDone.has(t.i + "-" + t.j)).slice(0, 3);

  host.innerHTML = `
   <section class="m-screen m-home-screen">
    <div class="tl-home-hero m-continue-hero">
     <div class="m-continue-top">
      <span class="tl-course-code">${esc(resumeCode)} · ${esc(resumeUnit)}</span>
      <span class="m-hero-stat">${allDone}/${allTotal} mastered</span>
     </div>
     <h1>${esc(resumeTitle)}</h1>
     <p>${esc(SUBJECT_META[resumeCode]?.full || resumeCode)} — pick up right where you left off or switch into the visualizer.</p>
     <div class="tl-home-actions">
      <button type="button" class="tl-start-btn" id="mContinueBtn">Continue Lesson →</button>
      <button type="button" class="tl-secondary-btn" id="mContinueVizBtn">Visualize</button>
      <button type="button" class="tl-secondary-btn" id="mHomeStudioBtn">✦ Studio</button>
     </div>
     <div class="m-hero-bar">
      <div class="m-hero-bar-labels">
       <span>${esc(activeCode)} Progress</span>
       <b>${activeProg.pct}% (${activeProg.count}/${activeProg.total})</b>
      </div>
      <div class="m-progress-track"><i style="width:${activeProg.pct}%"></i></div>
     </div>
    </div>

    <div class="m-next-up-card"><div class="m-section-head"><div><span class="m-kicker">UP NEXT</span><h2>Keep your momentum</h2></div></div><div class="m-next-up-list">${nextTopics.length ? nextTopics.map((t, index) => `<button type="button" class="m-next-up-row" data-next-i="${t.i}" data-next-j="${t.j}"><span>${index + 1}</span><b>${esc(t.name)}</b><small>Unit ${t.i + 1} · ${esc(t.code)}</small><i>→</i></button>`).join("") : '<p class="m-empty-inline">You have completed every topic in this subject. Choose another subject to continue.</p>'}</div></div>

    <div class="m-quick-stats">
     <button type="button" class="m-stat-btn" id="mQuickExplore">
      <strong>7</strong>
      <span>Courses</span>
     </button>
     <button type="button" class="m-stat-btn" id="mQuickFlow">
      <strong>${topicCount}</strong>
      <span>Indexed Topics</span>
     </button>
     <button type="button" class="m-stat-btn" id="mQuickFocus">
      <strong>${f.running ? api.fmtTimer(f.seconds) : f.preset + "m"}</strong>
      <span>${f.running ? "Timer Live" : "Focus Timer"}</span>
     </button>
    </div>

    <section class="m-app-overview" aria-label="Explore TraceLab">
     <div class="m-overview-heading">
      <div><span class="m-kicker">YOUR LEARNING WORKSPACE</span><h2>Everything you need to learn</h2></div>
      <span class="m-overview-count">7 subjects</span>
     </div>
     <div class="m-overview-grid">
      <button type="button" class="m-overview-tile is-courses" data-overview-go="courses"><span class="m-overview-icon">▦</span><b>Course library</b><small>Browse all subjects & topics</small><i>Explore →</i></button>
      <button type="button" class="m-overview-tile is-studio" data-overview-go="studio"><span class="m-overview-icon">⌘</span><b>Visual Studio</b><small>Watch algorithms execute</small><i>Open studio →</i></button>
      <button type="button" class="m-overview-tile is-flow" data-overview-flow="1"><span class="m-overview-icon">✧</span><b>Concept Flow</b><small>Learn with guided steps</small><i>Explore flows →</i></button>
      <button type="button" class="m-overview-tile is-notes" data-overview-go="notes"><span class="m-overview-icon">▤</span><b>Study notes</b><small>Notes, PDFs & focus timer</small><i>Open notes →</i></button>
      <button type="button" class="m-overview-tile is-progress" data-overview-go="progress"><span class="m-overview-icon">◔</span><b>My progress</b><small>Track your learning streak</small><i>View progress →</i></button>
     </div>
    </section>

    <div class="m-section-card">
     <div class="m-section-head">
      <div>
       <span class="m-kicker">SAVED FOR EXAM PREP</span>
       <h2>Pinned topics (${pins.length})</h2>
      </div>
      ${pins.length ? '<button type="button" class="m-text-btn" id="mClearPins">Clear</button>' : ""}
     </div>
     <div class="m-pins-row">${pinsHtml}</div>
    </div>

    <div class="m-section-head m-grid-head">
     <div>
      <span class="m-kicker">ALL COURSES · TAP TO EXPLORE TOPICS</span>
      <h2>Choose your subject</h2>
     </div>
    </div>
    <div class="tl-subject-grid">${courseTiles}</div>
   </section>
  `;

  host.querySelectorAll("[data-next-i]").forEach((btn) => btn.addEventListener("click", () => openLessonFrom("home", activeCode, Number(btn.dataset.nextI), Number(btn.dataset.nextJ), "Learn")));
  host.querySelectorAll("[data-overview-go]").forEach((btn) => {
   btn.addEventListener("click", () => renderScreen(btn.dataset.overviewGo));
  });
  host.querySelector("[data-overview-flow]")?.addEventListener("click", () => {
   state.studioMode = "flow";
   renderScreen("studio");
  });
  host.querySelector("#mContinueBtn")?.addEventListener("click", () => {
   openLessonFrom("home", resumeCode, resumeI, resumeJ, "Learn");
  });
  host.querySelector("#mContinueVizBtn")?.addEventListener("click", () => {
   openLessonFrom("home", resumeCode, resumeI, resumeJ, "Visualize");
  });
  host.querySelector("#mHomeStudioBtn")?.addEventListener("click", () => {
   state.studioMode = "flow";
   renderScreen("studio");
  });
  host.querySelector("#mQuickExplore")?.addEventListener("click", () => renderScreen("courses"));
  host.querySelector("#mQuickFlow")?.addEventListener("click", () => {
   state.studioMode = "flow";
   renderScreen("studio");
  });
  host.querySelector("#mQuickFocus")?.addEventListener("click", () => renderScreen("notes"));
  host.querySelector("#mClearPins")?.addEventListener("click", () => {
   api.saveBookmarks([]);
   renderHome();
  });
  host.querySelectorAll("[data-pin-idx]").forEach((btn) => {
   btn.addEventListener("click", () => {
    const p = pins[Number(btn.dataset.pinIdx)];
    if (p) openLessonFrom("home", p.code, p.i, p.j, "Learn");
   });
  });
  host.querySelectorAll("[data-home-course]").forEach((btn) => {
   btn.addEventListener("click", () => {
    const code = btn.dataset.homeCourse;
    api.switchCourseOnly(code);
    state.expandedUnits = new Set([0]);
    state.courseSearch = "";
    renderScreen("courses");
   });
  });
 }

 function renderCourses() {
  const host = api.ensureContentHost();
  if (!host) return;
  api.enterShellMode("courses");

  const activeCode = api.getActiveCode();
  const activeTitle = api.getActiveTitle();
  setTopbar(activeCode + " · Topics", activeTitle, false);

  const coursePills = api.catalog
   .map(([sc]) => {
    const active = sc === activeCode;
    return `<button type="button" class="m-course-pill ${active ? "is-active" : ""}" data-pick-course="${sc}"><b>${sc}</b><span>${esc(SUBJECT_META[sc]?.tag || "")}</span></button>`;
   })
   .join("");

  const units = api.getUnits();
  const doneSet = api.getDoneSet();
  const cur = api.getCur();
  const prog = api.savedProgressFor(activeCode, units);
  const q = state.courseSearch.trim().toLowerCase();

  let listMarkup = "";
  if (q && state.searchScope === "all") {
   const hits = api
    .allTopicIndex()
    .filter((item) => item.name.toLowerCase().includes(q) || item.code.toLowerCase().includes(q) || item.subject.toLowerCase().includes(q))
    .slice(0, 40);
   listMarkup = hits.length
    ? `<div class="m-search-hits">${hits
       .map(
        (h) => `
       <button type="button" class="m-topic-row" data-hit-code="${esc(h.code)}" data-hit-i="${h.i}" data-hit-j="${h.j}">
        <span class="m-row-badge">${esc(h.code)}</span>
        <div class="m-row-copy">
         <b>${esc(h.name)}</b>
         <small>Unit ${h.i + 1} · ${esc(h.subject)}</small>
        </div>
        <span class="m-row-arrow">→</span>
       </button>`
       )
       .join("")}</div>`
    : `<div class="m-empty-card">No matching topics across all 7 courses for "<b>${esc(state.courseSearch)}</b>".</div>`;
  } else {
   const unitCards = units
    .map((u, ui) => {
     const items = u[1]
      .map((tName, tj) => ({ name: tName, j: tj }))
      .filter((t) => !q || t.name.toLowerCase().includes(q));
     if (!items.length) return "";
     const uDoneCount = u[1].filter((_, tj) => doneSet.has(ui + "-" + tj)).length;
     const isOpen = !!q || state.expandedUnits.has(ui);
     const rows = isOpen
      ? items
         .map((item) => {
          const isDone = doneSet.has(ui + "-" + item.j);
          const isCur = cur && cur.i === ui && cur.j === item.j;
          const idxLabel = String(item.j + 1).padStart(2, "0");
          return `
           <button type="button" class="m-topic-row ${isCur ? "is-current" : ""} ${isDone ? "is-done" : ""}" data-open-i="${ui}" data-open-j="${item.j}">
            <span class="m-row-num">${isDone ? "✓" : idxLabel}</span>
            <div class="m-row-copy">
             <b>${esc(item.name)}</b>
             <small>${isDone ? "Completed" : isCur ? "Active topic" : "Tap to open lesson"}</small>
            </div>
            <span class="m-row-arrow">→</span>
           </button>`;
         })
         .join("")
      : "";
     return `
      <div class="m-unit-card ${isOpen ? "is-open" : ""}">
       <button type="button" class="m-unit-header" data-toggle-unit="${ui}" aria-expanded="${isOpen}">
        <div class="m-unit-meta">
         <span class="m-unit-tag">UNIT ${ui + 1}</span>
         <h3>${esc(u[0].replace(/^Unit\s+[IVX]+\s*·\s*/i, ""))}</h3>
         <small>${uDoneCount}/${u[1].length} completed</small>
        </div>
        <span class="m-unit-chevron">${isOpen ? "⌃" : "⌄"}</span>
       </button>
       ${isOpen ? `<div class="m-unit-list">${rows}</div>` : ""}
      </div>`;
    })
    .filter(Boolean)
    .join("");
   listMarkup = unitCards || `<div class="m-empty-card">No topics match "<b>${esc(state.courseSearch)}</b>" in ${esc(activeCode)}. Try switching scope to <b>All 7</b>.</div>`;
  }

  host.innerHTML = `
   <section class="m-screen m-courses-screen">
    <div class="m-course-pills">${coursePills}</div>

    <div class="m-courses-toolbar">
     <div class="m-search-box">
      <span class="m-search-glyph" aria-hidden="true">⌕</span>
      <input type="search" id="mCoursesSearchInput" placeholder="Search ${esc(activeCode)} topics…" value="${esc(state.courseSearch)}">
      ${state.courseSearch ? '<button type="button" id="mCoursesSearchClear" class="m-search-clear" aria-label="Clear">✕</button>' : ""}
     </div>
     <div class="m-scope-toggle" role="group" aria-label="Search scope">
      <button type="button" class="${state.searchScope === "course" ? "is-active" : ""}" data-scope="course">${esc(activeCode)}</button>
      <button type="button" class="${state.searchScope === "all" ? "is-active" : ""}" data-scope="all">All 7</button>
     </div>
    </div>

    <div class="m-course-summary-bar">
     <div>
      <strong>${esc(activeTitle)}</strong>
      <small>${prog.count} of ${prog.total} topics mastered · ${units.length} syllabus units</small>
     </div>
     <span class="m-pct-badge">${prog.pct}%</span>
    </div>

    <div class="m-units-stack">${listMarkup}</div>
   </section>
  `;

  host.querySelector("[data-pick-course].is-active")?.scrollIntoView({ block: "nearest", inline: "center" });

  host.querySelectorAll("[data-pick-course]").forEach((btn) => {
   btn.addEventListener("click", () => {
    api.switchCourseOnly(btn.dataset.pickCourse);
    state.expandedUnits = new Set([0]);
    renderCourses();
   });
  });

  const inp = host.querySelector("#mCoursesSearchInput");
  if (inp) {
   inp.addEventListener("input", () => {
    const pos = inp.selectionStart;
    state.courseSearch = inp.value;
    renderCourses();
    const nextInp = document.getElementById("mCoursesSearchInput");
    if (nextInp) {
     nextInp.focus();
     if (typeof pos === "number") nextInp.setSelectionRange(pos, pos);
    }
   });
  }
  host.querySelector("#mCoursesSearchClear")?.addEventListener("click", () => {
   state.courseSearch = "";
   renderCourses();
  });
  host.querySelectorAll("[data-scope]").forEach((b) => {
   b.addEventListener("click", () => {
    state.searchScope = b.dataset.scope;
    renderCourses();
   });
  });
  host.querySelectorAll("[data-toggle-unit]").forEach((btn) => {
   btn.addEventListener("click", () => {
    const ui = Number(btn.dataset.toggleUnit);
    if (state.expandedUnits.has(ui)) state.expandedUnits.delete(ui);
    else state.expandedUnits.add(ui);
    renderCourses();
   });
  });
  host.querySelectorAll("[data-open-i]").forEach((btn) => {
   btn.addEventListener("click", () => {
    openLessonFrom("courses", activeCode, Number(btn.dataset.openI), Number(btn.dataset.openJ), "Learn");
   });
  });
  host.querySelectorAll("[data-hit-code]").forEach((btn) => {
   btn.addEventListener("click", () => {
    openLessonFrom("courses", btn.dataset.hitCode, Number(btn.dataset.hitI), Number(btn.dataset.hitJ), "Learn");
   });
  });
 }

 function renderStudio() {
  const host = api.ensureContentHost();
  if (!host) return;
  const activeCode = api.getActiveCode();
  const modeLabel =
   state.studioMode === "flow" ? "Concept Flow" : state.studioMode === "labs" ? "Lab Practicals" : "Visualizer Lab";
  setTopbar("Studio · " + modeLabel, activeCode + " · Interactive Tools", false);

  const tabsHtml = `
   <div class="m-studio-switcher" role="tablist">
    <button type="button" class="${state.studioMode === "visualizer" ? "is-active" : ""}" data-studio-mode="visualizer">Visualizer</button>
    <button type="button" class="${state.studioMode === "flow" ? "is-active" : ""}" data-studio-mode="flow">Concept Flow</button>
    <button type="button" class="${state.studioMode === "labs" ? "is-active" : ""}" data-studio-mode="labs">Labs</button>
   </div>
  `;

  if (state.studioMode === "flow") {
   api.openFlowInContent();
   const switcherWrap = document.createElement("div");
   switcherWrap.className = "m-studio-flow-bar";
   switcherWrap.innerHTML = tabsHtml;
   host.prepend(switcherWrap);
   wireStudioModeButtons(switcherWrap);
   return;
  }

  if (state.studioMode === "labs") {
   api.enterShellMode("studio");
   host.innerHTML = `<section class="m-screen">${tabsHtml}<div id="mStudioLabsBody"></div></section>`;
   wireStudioModeButtons(host);
   const labsBody = host.querySelector("#mStudioLabsBody");
   api.renderLabsInto(labsBody);
   return;
  }

  // Visualizer Launcher Mode
  api.enterShellMode("studio");
  const cur = api.getCur();
  const q = state.studioFilter.trim().toLowerCase();
  const allVizTopics = api
   .allTopicIndex()
   .filter((item) => VIZ_KEYWORDS.test(item.name))
   .filter((item) => !q || item.name.toLowerCase().includes(q) || item.code.toLowerCase().includes(q))
   .slice(0, 24);

  host.innerHTML = `
   <section class="m-screen m-studio-screen">
    ${tabsHtml}
    <div class="tl-home-hero m-studio-hero">
     <span class="tl-course-code">INTERACTIVE VISUALIZER ENGINE</span>
     <h1>Run algorithms step by step</h1>
     <p>Launch live memory traces, sorting bars, trees, linked lists, SQL tables, or flexbox stages with custom inputs.</p>
     <div class="tl-home-actions">
      <button type="button" class="tl-start-btn" id="mLaunchCurViz">Open ${esc(cur ? cur.name : "Visualizer")} →</button>
     </div>
    </div>

    <div class="m-search-box">
     <span class="m-search-glyph" aria-hidden="true">⌕</span>
     <input type="search" id="mStudioVizFilter" placeholder="Filter visualizers (Sorting, BST, Dijkstra, SQL…)" value="${esc(state.studioFilter)}">
    </div>

    <div class="m-viz-grid">
     ${allVizTopics
      .map(
       (t) => `
      <button type="button" class="m-viz-card" data-viz-code="${esc(t.code)}" data-viz-i="${t.i}" data-viz-j="${t.j}">
       <span>${esc(t.code)}</span>
       <b>${esc(t.name)}</b>
       <small>Unit ${t.i + 1} · Open Visualizer →</small>
      </button>`
      )
      .join("")}
    </div>
   </section>
  `;

  wireStudioModeButtons(host);
  host.querySelector("#mLaunchCurViz")?.addEventListener("click", () => {
   openLessonFrom("studio", activeCode, cur ? cur.i : 0, cur ? cur.j : 0, "Visualize");
  });
  const vf = host.querySelector("#mStudioVizFilter");
  if (vf) {
   vf.addEventListener("input", () => {
    const pos = vf.selectionStart;
    state.studioFilter = vf.value;
    renderStudio();
    const nvf = document.getElementById("mStudioVizFilter");
    if (nvf) {
     nvf.focus();
     if (typeof pos === "number") nvf.setSelectionRange(pos, pos);
    }
   });
  }
  host.querySelectorAll("[data-viz-code]").forEach((btn) => {
   btn.addEventListener("click", () => {
    openLessonFrom("studio", btn.dataset.vizCode, Number(btn.dataset.vizI), Number(btn.dataset.vizJ), "Visualize");
   });
  });
 }

 function wireStudioModeButtons(root) {
  root.querySelectorAll("[data-studio-mode]").forEach((btn) => {
   btn.addEventListener("click", () => {
    state.studioMode = btn.dataset.studioMode;
    renderStudio();
   });
  });
 }

 function renderNotes() {
  const host = api.ensureContentHost();
  if (!host) return;
  api.enterShellMode("notes");
  setTopbar("Notes & Focus", "Pomodoro Study Timer & Syllabus PDFs", false);

  const curNote = state.noteCode && api.NOTES_FILES[state.noteCode] ? state.noteCode : "ALL";
  const labels = [
   ["ALL", "Library"],
   ["CSE205", "CSE205"],
   ["CSE202", "CSE202"],
   ["CSE310", "CSE310"],
   ["CSE326", "CSE326"],
   ["INT108", "INT108"],
   ["INT306", "INT306"],
   ["CSE101", "CSE101"],
  ];
  const pills = labels
   .map(([k, lbl]) => `<button type="button" class="tl-notes-pill ${k === curNote ? "is-active" : ""}" data-m-note="${k}">${lbl}</button>`)
   .join("");

  const f = api.focus.getState();

  host.innerHTML = `
   <section class="m-screen m-notes-screen">
    <div class="tl-dash-panel tl-focus-card" id="tlFocusCard">
     <div class="tl-focus-progress" aria-hidden="true"><i id="tlFocusBar" style="width:0%"></i></div>
     <div class="tl-focus-head">
      <span class="tl-focus-kicker"><i class="tl-focus-dot" aria-hidden="true"></i>STUDY FOCUS TIMER</span>
      <span class="tl-focus-badge" id="tlFocusModeLabel">${f.preset}m Deep Focus</span>
     </div>
     <div class="tl-focus-center">
      <span class="tl-timer-display" id="tlTimerDisplay">${api.fmtTimer(f.seconds)}</span>
      <small>Stays pinned in top bar while studying lessons</small>
     </div>
     <div class="tl-focus-console">
      <div class="tl-focus-presets" role="group" aria-label="Timer preset">
       <button type="button" class="${f.preset === 25 ? "is-active" : ""}" data-m-preset="25">25m</button>
       <button type="button" class="${f.preset === 15 ? "is-active" : ""}" data-m-preset="15">15m</button>
       <button type="button" class="${f.preset === 5 ? "is-active" : ""}" data-m-preset="5">5m</button>
      </div>
      <div class="tl-focus-actions">
       <button type="button" class="tl-focus-start" id="mFocusToggle">${f.running ? "Pause" : "Start"}</button>
       <button type="button" class="tl-focus-reset" id="mFocusReset" aria-label="Reset timer">↻</button>
      </div>
     </div>
    </div>

    <div class="tl-notes-bar">
     <div class="tl-notes-left">
      <span class="wt-eyebrow">OFFLINE STUDY NOTES · PDF READY</span>
      <div class="tl-notes-pills">${pills}</div>
     </div>
     <div class="tl-notes-actions">
      <button type="button" id="mNotesPrintBtn">🖨 Print / Save PDF</button>
     </div>
    </div>

    <iframe id="tlNotesFrame" class="tl-notes-frame" src="${api.NOTES_FILES[curNote]}" title="TraceLab Study Notes"></iframe>
   </section>
  `;

  host.querySelectorAll("[data-m-preset]").forEach((b) => {
   b.addEventListener("click", () => {
    api.focus.setPreset(Number(b.dataset.mPreset));
    renderNotes();
   });
  });
  host.querySelector("#mFocusToggle")?.addEventListener("click", () => {
   if (api.focus.getState().running) api.focus.pause();
   else api.focus.start();
   renderNotes();
  });
  host.querySelector("#mFocusReset")?.addEventListener("click", () => {
   api.focus.reset();
   renderNotes();
  });
  const notesFrame = host.querySelector("#tlNotesFrame");
  notesFrame?.addEventListener("load", () => {
   try {
    const doc = notesFrame.contentDocument;
    if (!doc || doc.getElementById("tl-embedded-notes-chrome")) return;
    const style = doc.createElement("style");
    style.id = "tl-embedded-notes-chrome";
    style.textContent = "header.notes-top nav{display:none!important}header.notes-top{top:0!important;margin-top:0!important;border-radius:0 0 16px 16px!important}";
    doc.head.appendChild(style);
   } catch (_e) {}
  });

  host.querySelectorAll("[data-m-note]").forEach((btn) => {
   btn.addEventListener("click", () => {
    const k = btn.dataset.mNote;
    if (!api.NOTES_FILES[k]) return;
    state.noteCode = k;
    host.querySelectorAll("[data-m-note]").forEach((x) => x.classList.toggle("is-active", x === btn));
    const frame = document.getElementById("tlNotesFrame");
    if (frame) frame.src = api.NOTES_FILES[k];
   });
  });
  host.querySelector("#mNotesPrintBtn")?.addEventListener("click", () => {
   api.printNotesFrame(document.getElementById("tlNotesFrame"));
  });
  syncTimerPill();
 }


 function renderProgress() {
  const host = api.ensureContentHost();
  if (!host) return;
  api.enterShellMode("progress");
  setTopbar("My Progress", "Your learning journey across TraceLab", false);

  const pins = api.getBookmarks() || [];
  const resume = api.getResumeTarget();
  let totalDone = 0, totalTopics = 0;
  const rows = api.catalog.map(([code, title, getUnits]) => {
   const units = getUnits();
   const p = api.savedProgressFor(code, units);
   totalDone += p.count;
   totalTopics += p.total;
   return { code, title, units, ...p };
  });
  const overall = totalTopics ? Math.round(totalDone / totalTopics * 100) : 0;
  const courseCards = rows.map((r) => `
   <button type="button" class="m-progress-course" data-progress-course="${esc(r.code)}">
    <span class="m-progress-course-top"><b>${esc(r.code)}</b><strong>${r.pct}%</strong></span>
    <span class="m-progress-course-name">${esc(r.title)}</span>
    <span class="m-progress-track"><i style="width:${r.pct}%"></i></span>
    <small>${r.count} of ${r.total} topics completed · ${r.units.length} units</small>
   </button>`).join("");
  const pinsHtml = pins.length ? pins.map((p, idx) => `
   <button type="button" class="m-progress-pin" data-progress-pin="${idx}">
    <span>★ ${esc(p.code)}</span><b>${esc(p.name)}</b><i>Open lesson →</i>
   </button>`).join("") : '<p class="m-progress-empty">Your saved topics will appear here. Pin a lesson to keep it close for revision.</p>';

  host.innerHTML = `
   <section class="m-screen m-progress-screen">
    <div class="m-progress-overview">
     <div class="m-progress-overview-copy">
      <span class="m-kicker">YOUR STUDY OVERVIEW</span>
      <h1>Small steps. Real progress.</h1>
      <p>Track completed topics across all seven TraceLab subjects and jump back into your learning.</p>
     </div>
     <div class="m-progress-ring" style="--progress:${overall}%"><strong>${overall}%</strong><small>OVERALL</small></div>
    </div>
    <div class="m-progress-metrics">
     <div><strong>${totalDone}</strong><span>Topics completed</span></div>
     <div><strong>${totalTopics-totalDone}</strong><span>Topics remaining</span></div>
     <div><strong>${rows.length}</strong><span>Subjects available</span></div>
    </div>
    ${resume ? `<button type="button" class="m-progress-resume" id="mProgressResume"><span class="m-kicker">PICK UP WHERE YOU LEFT OFF</span><b>${esc(resume.name)}</b><small>${esc(resume.code)} · Unit ${resume.i+1}</small><strong>Continue learning →</strong></button>` : ""}
    <div class="m-section-head"><div><span class="m-kicker">SUBJECT BREAKDOWN</span><h2>Progress by course</h2></div></div>
    <div class="m-progress-course-list">${courseCards}</div>
    <div class="m-section-card">
     <div class="m-section-head"><div><span class="m-kicker">REVISION SHORTLIST</span><h2>Saved topics (${pins.length})</h2></div>${pins.length ? '<button type="button" class="m-text-btn" id="mProgressClearPins">Clear</button>' : ""}</div>
     <div class="m-progress-pins">${pinsHtml}</div>
    </div>
   </section>
  `;

  host.querySelectorAll("[data-progress-course]").forEach((btn) => btn.addEventListener("click", () => {
   api.switchCourseOnly(btn.dataset.progressCourse);
   state.expandedUnits = new Set([0]);
   state.courseSearch = "";
   renderScreen("courses");
  }));
  host.querySelectorAll("[data-progress-pin]").forEach((btn) => btn.addEventListener("click", () => {
   const p = pins[Number(btn.dataset.progressPin)];
   if (p) openLessonFrom("progress", p.code, p.i, p.j, "Learn");
  }));
  host.querySelector("#mProgressClearPins")?.addEventListener("click", () => {
   api.saveBookmarks([]);
   renderProgress();
  });
  host.querySelector("#mProgressResume")?.addEventListener("click", () => {
   if (resume) openLessonFrom("progress", resume.code, resume.i, resume.j, "Learn");
  });
 }

 function openJumpSheet() {
  document.getElementById("tlJumpSheet")?.remove();
  const overlay = document.createElement("div");
  overlay.id = "tlJumpSheet";
  overlay.className = "tl-jump-overlay";
  const subjects = api.catalog.map(([code, title]) =>
   `<button type="button" class="tl-jump-subject" data-jump-subject="${esc(code)}"><b>${esc(code)}</b><span>${esc(title)}</span></button>`
  ).join("");
  overlay.innerHTML = `
   <div class="tl-jump-backdrop" data-jump-close></div>
   <section class="tl-jump-sheet" role="dialog" aria-modal="true" aria-labelledby="tlJumpTitle">
    <div class="tl-jump-grabber"></div>
    <div class="tl-jump-heading"><div><span>QUICK NAVIGATION</span><h2 id="tlJumpTitle">Jump to a topic</h2></div><button type="button" aria-label="Close" data-jump-close>×</button></div>
    <label class="tl-jump-search"><span aria-hidden="true">⌕</span><input id="tlJumpSearch" type="search" placeholder="Search all 7 subjects…" autocomplete="off"></label>
    <div class="tl-jump-results" id="tlJumpResults"><p>Choose a subject or search across all topics.</p></div>
    <div class="tl-jump-subjects" aria-label="Choose subject">${subjects}</div>
   </section>`;
  document.body.appendChild(overlay);
  const close = () => { overlay.remove(); document.removeEventListener("keydown", onKey); syncDockAndBody(); };
  const onKey = (event) => { if (event.key === "Escape") close(); };
  document.addEventListener("keydown", onKey);
  overlay.querySelectorAll("[data-jump-close]").forEach((el) => el.addEventListener("click", close));
  const results = overlay.querySelector("#tlJumpResults");
  const search = overlay.querySelector("#tlJumpSearch");
  const open = (code, i, j) => {
   close();
   openLessonFrom("courses", code, i, j, "Learn");
  };
  overlay.querySelectorAll("[data-jump-subject]").forEach((btn) => btn.addEventListener("click", () => {
   const code = btn.dataset.jumpSubject;
   close();
   api.switchCourseOnly(code);
   state.expandedUnits = new Set([0]);
   state.courseSearch = "";
   renderScreen("courses");
  }));
  search.addEventListener("input", () => {
   const q = search.value.trim().toLowerCase();
   if (!q) { results.innerHTML = "<p>Choose a subject or search across all topics.</p>"; return; }
   const hits = api.allTopicIndex().filter((item) =>
    item.name.toLowerCase().includes(q) || item.code.toLowerCase().includes(q) || item.subject.toLowerCase().includes(q)
   ).slice(0, 30);
   results.innerHTML = hits.length ? hits.map((item, index) =>
    `<button type="button" class="tl-jump-result" data-jump-hit="${index}"><b>${esc(item.name)}</b><span>${esc(item.code)} · Unit ${item.i + 1} · ${esc(item.subject)}</span></button>`
   ).join("") : "<p>No matching topics. Try another search.</p>";
   results.querySelectorAll("[data-jump-hit]").forEach((btn) => btn.addEventListener("click", () => {
    const item = hits[Number(btn.dataset.jumpHit)];
    if (item) open(item.code, item.i, item.j);
   }));
  });
  search.focus();
 }

 function renderScreen(tabName) {
  const navTabs = ["home", "courses", "studio", "notes", "progress"];
  const previousTab = state.tab || "home";
  let nextTab = tabName || "home";
  if (nextTab === "jump") {
   nav.dataset.activeTab = "jump";
   nav.style.setProperty("--nav-index", "2");
   nav.querySelectorAll("[data-tab]").forEach((btn) => {
    const active = btn.dataset.tab === "jump";
    btn.classList.toggle("is-active", active);
    if (active) btn.setAttribute("aria-current", "page"); else btn.removeAttribute("aria-current");
   });
   openJumpSheet();
   return;
  }
  if (nextTab === "today") nextTab = "home";
  if (nextTab === "path") nextTab = "courses";
  const direction = navTabs.indexOf(nextTab) >= navTabs.indexOf(previousTab) ? "next" : "prev";
  state.tab = nextTab;
  state.inLesson = false;
  syncDockAndBody();
  if (state.tab === "home") renderHome();
  else if (state.tab === "courses") renderCourses();
  else if (state.tab === "studio") renderStudio();
  else if (state.tab === "notes") renderNotes();
  else if (state.tab === "progress") renderProgress();
  const screen = document.querySelector("#content .m-screen");
  if (screen) {
   screen.dataset.screen = state.tab;
   if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    screen.classList.remove("m-screen-enter", "tl-screen-next", "tl-screen-prev");
    void screen.offsetWidth;
    screen.classList.add("m-screen-enter", direction === "next" ? "tl-screen-next" : "tl-screen-prev");
   }
  }
  window.scrollTo({ top: 0, behavior: "auto" });
 }

 // Bottom Navigation Bar clicks
 nav.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-tab]");
  if (!btn) return;
  renderScreen(btn.dataset.tab);
 });

 // Minimal App Bar Back Button
 if (backBtn) {
  backBtn.addEventListener("click", () => exitLessonTo(state.returnTab));
 }

 // Minimal App Bar Theme Toggle
 if (themeBtn) {
  themeBtn.addEventListener("click", () => {
   document.getElementById("theme")?.click();
   setTimeout(syncThemeButton, 16);
  });
 }

 // Minimal App Bar Live Focus Timer Pill
 if (timerPill) {
  timerPill.addEventListener("click", () => {
   if (api.focus.getState().running) api.focus.pause();
   else api.focus.start();
   syncTimerPill();
  });
 }

 // Sync Lesson Topbar when stepping Prev/Next inside a lesson
 document.addEventListener("click", (e) => {
  if (e.target.closest("#prevTopicBtn") || e.target.closest("#nextTopicBtn")) {
   setTimeout(() => {
    if (state.inLesson) syncLessonTopbar();
   }, 0);
  }
 });

 window.addEventListener("tracelab:lesson-opened", () => {
  state.inLesson = true;
  syncDockAndBody();
  syncLessonTopbar();
 });

 // Keep top timer pill updated every second when running
 setInterval(() => {
  syncTimerPill();
 }, 1000);

 // Android hardware Back key handler called from MainActivity.kt
 window.__tracelabMobileBack = () => {
  if (document.getElementById("tlJumpSheet")) {
   document.getElementById("tlJumpSheet").remove();
   syncDockAndBody();
   return true;
  }
  if (state.inLesson) {
   exitLessonTo(state.returnTab);
   return true;
  }
  if (state.tab !== "home") {
   renderScreen("home");
   return true;
  }
  return false;
 };

 window.__tracelabGoHome = () => renderScreen("home");

 // Override desktop-originated jump buttons seamlessly inside Studio/Notes
 const wtOpenCheck = document.getElementById("content");
 if (wtOpenCheck) {
  window.addEventListener("tracelab:app-ready", () => renderScreen("home"), { once: true });
 }

 // Render immediately since index.html inline script already finished
 renderScreen("home");
})();
