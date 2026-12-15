import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
import { calculateNextReview, extractFlashcards } from "../workers/tracelab/src/admin-intelligence.js";

test("spaced repetition starts at one day and extends after successful reviews", () => {
  const first = calculateNextReview({}, 4, new Date("2026-12-11T00:00:00.000Z"));
  assert.equal(first.intervalDays, 1);
  assert.equal(first.repetitions, 1);
  const second = calculateNextReview({ interval_days: first.intervalDays, repetitions: first.repetitions, ease_factor: first.easeFactor }, 4, new Date("2026-12-12T00:00:00.000Z"));
  assert.equal(second.intervalDays, 6);
  assert.equal(second.repetitions, 2);
  assert.ok(second.easeFactor >= 1.3 && second.easeFactor <= 3);
});

test("low-quality review resets repetitions and records a lapse", () => {
  const next = calculateNextReview({ interval_days: 12, repetitions: 4, ease_factor: 2.4, lapses: 2 }, 1, new Date("2026-12-11T00:00:00.000Z"));
  assert.equal(next.intervalDays, 1);
  assert.equal(next.repetitions, 0);
  assert.equal(next.lapses, 3);
  assert.equal(next.dueAt, "2026-12-12T00:00:00.000Z");
});

test("flashcard extraction uses published note questions and a summary without duplicates", () => {
  const cards = extractFlashcards({
    title: "Binary Search",
    summary: "Binary search repeatedly halves the search interval in a sorted array.",
    blocks: [{ type: "important_questions", items: [
      { question: "What is binary search?", answer: "It searches a sorted collection by repeatedly halving the interval." },
      { question: "What is its complexity?", answer: "O(log n) time." },
      { question: "What is binary search?", answer: "Duplicate prompt should be discarded." }
    ] }]
  });
  assert.equal(cards.length, 3);
  assert.match(cards[0].prompt, /binary search/i);
  assert.match(cards[2].prompt, /Summarize:/);
});

test("remaining browser scripts and existing admin module parse without syntax errors", () => {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const frontend = path.resolve(here, "../../frontend");
  for (const file of ["js/learning-tracker.js", "js/admin/modules-p5.js", "js/admin/modules-p1.js"]) {
    const source = fs.readFileSync(path.join(frontend, file), "utf8");
    assert.doesNotThrow(() => new vm.Script(source, { filename: file }), file);
  }
  assert.equal(fs.existsSync(path.join(frontend, "learning-hub.html")), false);
  assert.equal(fs.existsSync(path.join(frontend, "js/walkthrough-studio.js")), false);
});

test("YouTube embeds set a referrer policy and Android fullscreen delegates to the host", () => {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const root = path.resolve(here, "../..");
  const frontendHtml = fs.readFileSync(path.join(root, "frontend/index.html"), "utf8");
  const androidHtml = fs.readFileSync(path.join(root, "android/app/src/main/assets/www/index.html"), "utf8");
  const androidActivity = fs.readFileSync(path.join(root, "android/app/src/main/kotlin/com/tracelab/app/MainActivity.kt"), "utf8");

  for (const html of [frontendHtml, androidHtml]) {
    assert.match(html, /<meta name="referrer" content="strict-origin-when-cross-origin">/);
    assert.match(html, /widget_referrer:isStandaloneApp/);
  }
  assert.match(androidActivity, /showCustomView\(view, callback\)/);
  assert.match(androidActivity, /hideCustomView\(\)/);
  assert.doesNotMatch(androidActivity, /onShowCustomView\(view, callback\)/);
});

test("exam schedule omits the public leaderboard and does not request leaderboard data", async () => {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const frontend = path.resolve(here, "../../frontend");
  const source = fs.readFileSync(path.join(frontend, "js/exam-center.js"), "utf8");
  const host = { innerHTML: "" };
  const requestedRoutes = [];
  const window = {
    TraceLabAPI: {
      request: async (route) => {
        requestedRoutes.push(route);
        return {};
      },
      getSettings: async () => ({}),
    },
  };
  const document = {
    getElementById: (id) => id === "content" ? host : null,
    querySelectorAll: () => [],
  };

  new vm.Script(source, { filename: "exam-center.js" }).runInNewContext({ window, document });
  await window.TraceLabExamCenter.open();

  assert.match(host.innerHTML, /Daily Exam Plan/);
  assert.doesNotMatch(host.innerHTML, /Top Scholars Leaderboard|tlExamLeaderboard|Leaderboard/);
  assert.ok(!requestedRoutes.includes("/api/v1/leaderboard"));
});


test("Browse home inline scripts and the redesigned home controls parse cleanly", () => {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const frontend = path.resolve(here, "../../frontend");
  const html = fs.readFileSync(path.join(frontend, "browse.html"), "utf8");
  const inlineScripts = [...html.matchAll(/<script\b(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)];
  assert.ok(inlineScripts.length >= 1, "browse page should contain its curriculum interaction script");
  inlineScripts.forEach((match, index) => {
    if (match[1].trim()) assert.doesNotThrow(() => new vm.Script(match[1], { filename: "browse-inline-" + index }), "browse inline script " + index);
  });
  for (const id of ["browseContinueBtn", "browseNotesBtn", "browseCourseGrid", "browseSemPills", "browseOverallProgressFill", "browseUnitsGrid", "browseLaunchVizBtn", "browseLaunchCourseBtn"]) {
    assert.ok(html.includes('id="' + id + '"'), "missing browse home control: " + id);
  }
  assert.match(html, /tl-browse-hero-art/);
});


test("student dashboard header keeps supported controls and omits Concept Flow", () => {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const frontend = path.resolve(here, "../../frontend");
  const html = fs.readFileSync(path.join(frontend, "index.html"), "utf8");
  const css = fs.readFileSync(path.join(frontend, "css/daylight-studio.css"), "utf8");
  const scripts = [...html.matchAll(/<script\b(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)];
  assert.ok(scripts.length > 0, "student dashboard inline scripts should exist");
  assert.doesNotThrow(() => new vm.Script(scripts.at(-1)[1], { filename: "student-dashboard-header-inline.js" }));
  for (const id of [
    "brandHome", "subjectSwitch", "subjectSwitchCode", "subjectSwitchTitle", "subjectMenu",
    "search", "notifBellBtn", "adminPortalBtn", "accountBtn", "homeBtn",
    "notesBtn", "examCenterBtn", "compilerSwitch", "railDailyBtn", "railInterviewBtn",
    "railVaultBtn", "topPct", "topProgressFill", "labs"
  ]) assert.ok(html.includes('id="' + id + '"'), "missing existing header control: " + id);
  assert.doesNotMatch(html, /id="walkthroughBtn"|js\/walkthrough-studio\.js/);
  assert.doesNotMatch(html, /learning-hub\.html/);
  assert.match(html, /tl-brand-divider/);
  assert.match(html, /tl-nav-icon/);
  assert.match(html, /Course Progress/);
  assert.match(css, /Student dashboard header refresh/);
  assert.match(css, /@media \(max-width: 680px\)/);
});

test("React topic selection stays in the new workspace instead of opening the legacy page", () => {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const root = path.resolve(here, "../..");
  const app = fs.readFileSync(path.join(root, "web/src/App.tsx"), "utf8");
  assert.match(app, /Open in Notes/);
  assert.doesNotMatch(app, /classic\.html/);
  assert.doesNotMatch(app, /DailyLearningHub|dailyHubEnabled/);
});
