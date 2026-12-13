import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");

// Import all modular Cloudflare Worker handlers directly and also verify worker entry routes
import {
  ensurePhase1Schema,
  resolveAdminActor,
  handleAdminPhase1,
} from "../workers/tracelab/src/admin-core.js";
import { handlePublicPhase2, handleAdminPhase2 } from "../workers/tracelab/src/admin-cms.js";
import { handlePublicPhase3, handleAdminPhase3 } from "../workers/tracelab/src/admin-pages.js";
import { handlePublicPhase4, handleAdminPhase4 } from "../workers/tracelab/src/admin-learning.js";
import { handlePublicPhase5, handleAdminPhase5 } from "../workers/tracelab/src/admin-platform.js";
import tracelabWorker from "../workers/tracelab/worker.js";

const catalog = JSON.parse(fs.readFileSync(path.join(rootDir, "data/courses.json"), "utf8"));
const staticCourses = catalog.courses || [];
const staticTopics = staticCourses.flatMap((c) =>
  (c.units || []).flatMap((u, ui) =>
    (u.topics || []).map((name, ti) => ({
      subjectCode: c.subjectCode,
      subjectName: c.displayName,
      unitIndex: ui,
      topicIndex: ti,
      unitTitle: u.title,
      topicName: name,
    }))
  )
);

// Load SQLite synchronously via node:sqlite (Node 22.13+ / 24 / 26)
let DatabaseSync = null;
try {
  ({ DatabaseSync } = await import("node:sqlite"));
} catch {
  // Older Node 22.x without --experimental-sqlite falls back gracefully
}

function createD1Shim(sqliteDb) {
  const execSchema = (sql) => sqliteDb.exec(sql);
  const normalizeSql = (sql) =>
    sql
      // D1 uses strftime('%Y-%m-%dT%H:%M:%fZ','now') which works identically in modern SQLite
      .replace(/\bON\s+CONFLICT\b/gi, "ON CONFLICT");

  const prepare = (rawSql) => {
    const sql = normalizeSql(rawSql);
    let binds = [];
    const stmt = {
      bind(...args) {
        binds = args.map((v) => (v === undefined ? null : v));
        return stmt;
      },
      async first() {
        const s = sqliteDb.prepare(sql);
        return s.get(...binds) ?? null;
      },
      async all() {
        const s = sqliteDb.prepare(sql);
        return { results: s.all(...binds) || [] };
      },
      async run() {
        const s = sqliteDb.prepare(sql);
        const info = s.run(...binds);
        return { success: true, meta: { changes: info.changes } };
      },
    };
    return stmt;
  };
  const batch = async (stmts) => {
    const res = [];
    for (const s of stmts) res.push(await s.run());
    return res;
  };
  return { prepare, batch, execSchema };
}

function makeTestHarness() {
  assert.ok(DatabaseSync, "node:sqlite DatabaseSync must be available");
  const rawDb = new DatabaseSync(":memory:");
  // Bootstrap base migrations 001..008 in order
  const migrationFiles = fs
    .readdirSync(path.join(rootDir, "migrations"))
    .filter((f) => f.endsWith(".sql"))
    .sort();
  for (const file of migrationFiles) {
    rawDb.exec(fs.readFileSync(path.join(rootDir, "migrations", file), "utf8"));
  }
  const db = createD1Shim(rawDb);

  // Mock users by bearer token
  const now = new Date().toISOString();
  const TOKENS = {
    "tok-super": { id: "u_super", email: "jyothiradithya6675@gmail.com", email_confirmed_at: now, user_metadata: { full_name: "Owner Super" } },
    "tok-content": { id: "u_content", email: "editor@tracelab.dev", email_confirmed_at: now, user_metadata: { full_name: "Content Editor" } },
    "tok-exam": { id: "u_exam", email: "exams@tracelab.dev", email_confirmed_at: now, user_metadata: { full_name: "Exam Admin" } },
    "tok-support": { id: "u_support", email: "support@tracelab.dev", email_confirmed_at: now, user_metadata: { full_name: "Support Agent" } },
    "tok-student": { id: "u_student", email: "student@tracelab.dev", email_confirmed_at: now, user_metadata: { full_name: "Student A" } },
    "tok-restricted": { id: "u_bad", email: "bad@tracelab.dev", email_confirmed_at: now, user_metadata: { full_name: "Restricted Student" } },
  };

  // Pre-seed non-owner staff roles + student profiles
  rawDb.prepare(`INSERT INTO user_profiles (user_id, email, full_name, role, points, is_restricted, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`).run("u_content", "editor@tracelab.dev", "Content Editor", "content_admin", 50, 0, now, now);
  rawDb.prepare(`INSERT INTO user_profiles (user_id, email, full_name, role, points, is_restricted, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`).run("u_exam", "exams@tracelab.dev", "Exam Admin", "exam_admin", 20, 0, now, now);
  rawDb.prepare(`INSERT INTO user_profiles (user_id, email, full_name, role, points, is_restricted, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`).run("u_support", "support@tracelab.dev", "Support Agent", "support_admin", 10, 0, now, now);
  rawDb.prepare(`INSERT INTO user_profiles (user_id, email, full_name, role, points, is_restricted, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`).run("u_student", "student@tracelab.dev", "Student A", "student", 120, 0, now, now);
  rawDb.prepare(`INSERT INTO user_profiles (user_id, email, full_name, role, points, is_restricted, restricted_reason, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`).run("u_bad", "bad@tracelab.dev", "Restricted Student", "student", 0, 1, "Spam violation", now, now);

  const env = { DB: db, ADMIN_PASSCODE: "test-passcode-123", GEMINI_API_KEY: "test-secret-never-leak" };

  const json = (data, status = 200) =>
    new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json" } });

  const readBody = async (req) => {
    const t = await req.text();
    return t ? JSON.parse(t) : {};
  };

  const identity = async (req) => {
    const auth = req.headers.get("authorization") || "";
    const tok = auth.replace(/^Bearer\s+/i, "").trim();
    return TOKENS[tok] || null;
  };

  const ensureUserProfile = async (d1, _e, user) => {
    const row = await d1.prepare(`SELECT * FROM user_profiles WHERE user_id = ?`).bind(user.id).first();
    const isOwner = user.email === "jyothiradithya6675@gmail.com";
    const role = isOwner ? "super_admin" : row?.role || "student";
    if (!row) {
      await d1.prepare(`INSERT INTO user_profiles (user_id, email, full_name, role, points, created_at, updated_at) VALUES (?, ?, ?, ?, 0, ?, ?)`).bind(user.id, user.email, user.user_metadata.full_name, role, now, now).run();
    }
    return {
      userId: user.id,
      email: user.email,
      fullName: user.user_metadata.full_name,
      role,
      points: Number(row?.points || 0),
    };
  };

  const ownerEmailSet = () => new Set(["jyothiradithya6675@gmail.com"]);

  const getPlatformSettings = async (d1) => {
    const rows = (await d1.prepare(`SELECT key, value_json FROM platform_settings`).all()).results || [];
    const out = { semesters: [], examDates: [], banner: null, websiteConfig: {}, androidConfig: { latestVersionCode: 20 } };
    for (const r of rows) {
      try { out[r.key] = JSON.parse(r.value_json); } catch {}
    }
    return out;
  };

  async function dispatch(method, reqPath, { token = null, body = null } = {}) {
    await ensurePhase1Schema(db);
    const url = new URL("https://tracelab.test" + reqPath);
    const pathClean = url.pathname.replace(/^\/api/, "") || "/";
    const headers = new Headers();
    if (token) headers.set("authorization", `Bearer ${token}`);
    if (body !== null) headers.set("content-type", "application/json");
    const req = new Request(url.toString(), {
      method,
      headers,
      body: body !== null ? JSON.stringify(body) : undefined,
    });

    for (const fn of [
      () => handlePublicPhase2(req, env, pathClean, { json, staticCourses }),
      () => handlePublicPhase3(req, env, pathClean, { json }),
      () => handlePublicPhase4(req, env, pathClean, { json }),
      () => handlePublicPhase5(req, env, pathClean, { json }),
    ]) {
      const r = await fn();
      if (r) return r;
    }

    if (pathClean.startsWith("/v1/admin")) {
      const actor = await resolveAdminActor(req, env, { identity, ensureUserProfile, ownerEmailSet });
      if (actor.error) return json({ error: actor.error, reason: actor.reason }, actor.status || 403);
      for (const fn of [
        () => handleAdminPhase1(req, env, url, pathClean, actor, { json, readBody, courses: staticCourses, topics: staticTopics, getPlatformSettings }),
        () => handleAdminPhase2(req, env, url, pathClean, actor, { json, readBody, staticCourses }),
        () => handleAdminPhase3(req, env, url, pathClean, actor, { json, readBody }),
        () => handleAdminPhase4(req, env, url, pathClean, actor, { json, readBody }),
        () => handleAdminPhase5(req, env, url, pathClean, actor, { json, readBody, getPlatformSettings, defaultAndroidConfig: { latestVersionCode: 20 } }),
      ]) {
        const r = await fn();
        if (r) return r;
      }
    }
    return json({ error: "not_found" }, 404);
  }

  return { dispatch, rawDb, db };
}

test("Phase 1: RBAC auth, restricted roles, and Super Admin privilege escalation locks", { skip: !DatabaseSync }, async () => {
  const { dispatch } = makeTestHarness();

  // Unauthenticated blocked
  const unauth = await dispatch("GET", "/api/v1/admin/me");
  assert.equal(unauth.status, 401);

  // Ordinary student blocked
  const stu = await dispatch("GET", "/api/v1/admin/me", { token: "tok-student" });
  assert.equal(stu.status, 403);

  // Content admin allowed in curriculum/notes, blocked in RBAC roles
  const cNotes = await dispatch("GET", "/api/v1/admin/notes/topics", { token: "tok-content" });
  assert.equal(cNotes.status, 200);
  const cRoles = await dispatch("GET", "/api/v1/admin/roles", { token: "tok-content" });
  assert.equal(cRoles.status, 403);

  // Support admin can adjust student XP, but CANNOT escalate anyone to super_admin or touch super_admin
  const xpOk = await dispatch("PATCH", "/api/v1/admin/users/u_student", {
    token: "tok-support",
    body: { deltaPoints: 25, reason: "Bug bounty" },
  });
  assert.equal(xpOk.status, 200);
  const escBlocked = await dispatch("PATCH", "/api/v1/admin/users/u_student", {
    token: "tok-support",
    body: { role: "super_admin" },
  });
  assert.equal(escBlocked.status, 403);

  // Super Admin works across everything and generates audit logs
  const auditRes = await dispatch("GET", "/api/v1/admin/audit-logs", { token: "tok-super" });
  assert.equal(auditRes.status, 200);
  const auditJson = await auditRes.json();
  assert.ok(auditJson.logs.some((l) => l.action === "user.update" && l.resource_id === "u_student"));
});

test("Phase 2: Safe 471-topic seed, curriculum CRUD, Draft->Publish isolation & Revision rollback", { skip: !DatabaseSync }, async () => {
  const { dispatch } = makeTestHarness();

  const curRes = await dispatch("GET", "/api/v1/admin/curriculum", { token: "tok-content" });
  assert.equal(curRes.status, 200);
  const curJson = await curRes.json();
  assert.equal(curJson.totalCourses, 7);
  assert.equal(curJson.totalTopics, 471);

  // Create custom course + unit + topic
  const crsRes = await dispatch("POST", "/api/v1/admin/courses", {
    token: "tok-content",
    body: { subjectCode: "CSE450", title: "Distributed Systems", semesterId: "sem-3", tag: "Dist" },
  });
  assert.equal(crsRes.status, 201);

  // Re-running safe import MUST NOT destroy custom edits or 471 base topics
  const syncRes = await dispatch("POST", "/api/v1/admin/curriculum/import", { token: "tok-content" });
  assert.equal(syncRes.status, 200);
  const syncJson = await syncRes.json();
  assert.equal(syncJson.summary.insertedTopics, 0);

  // Save Draft v1 on CSE205 0-0 -> student API must still report published: false!
  const v1Doc = { title: "Draft Title V1", blocks: [{ id: "b1", type: "paragraph", text: "Secret unpublished draft" }] };
  const draftRes = await dispatch("PUT", "/api/v1/admin/notes/CSE205/0-0/draft", {
    token: "tok-content",
    body: { document: v1Doc, summary: "Draft v1" },
  });
  assert.equal(draftRes.status, 200);

  const pubBefore = await (await dispatch("GET", "/api/v1/topics/CSE205/0-0/content")).json();
  assert.equal(pubBefore.published, false);
  assert.equal(pubBefore.content, null);

  // Publish Draft v1 -> student API returns v1
  const pub1 = await dispatch("POST", "/api/v1/admin/notes/CSE205/0-0/publish", {
    token: "tok-content",
    body: { document: v1Doc, summary: "Initial publish" },
  });
  assert.equal(pub1.status, 200);

  // Publish v2
  const v2Doc = { title: "Published V2", blocks: [{ id: "b1", type: "paragraph", text: "Live V2 text" }] };
  await dispatch("POST", "/api/v1/admin/notes/CSE205/0-0/publish", {
    token: "tok-content",
    body: { document: v2Doc, summary: "Second version" },
  });

  // Rollback via Phase 1 global revision restore to v1!
  const revsJson = await (await dispatch("GET", "/api/v1/admin/revisions?resourceType=topic_content", { token: "tok-super" })).json();
  const revV1 = revsJson.revisions.find((r) => r.summary === "Initial publish");
  assert.ok(revV1, "v1 revision recorded");
  const restoreRes = await dispatch("POST", `/api/v1/admin/revisions/${revV1.id}/restore`, { token: "tok-content" });
  assert.equal(restoreRes.status, 200);

  const pubAfterRollback = await (await dispatch("GET", "/api/v1/topics/CSE205/0-0/content")).json();
  assert.equal(pubAfterRollback.published, true);
  assert.equal(pubAfterRollback.content.title, "Draft Title V1");
});

test("Phase 3: Page Builder Draft/Publish & Design System WCAG AA contrast validation", { skip: !DatabaseSync }, async () => {
  const { dispatch } = makeTestHarness();

  // Reject unreadable contrast (white text on white background)
  const badTheme = await dispatch("PUT", "/api/v1/admin/design-system/draft", {
    token: "tok-super",
    body: { tokens: { textColor: "#ffffff", backgroundColor: "#f8fafc", surfaceColor: "#ffffff" } },
  });
  assert.equal(badTheme.status, 400);

  // Publish valid accessible palette
  const goodTheme = await dispatch("POST", "/api/v1/admin/design-system/publish", {
    token: "tok-super",
    body: { tokens: { primaryColor: "#1d4ed8", textColor: "#0f172a", backgroundColor: "#f8fafc", surfaceColor: "#ffffff", borderRadiusPx: 12 } },
  });
  assert.equal(goodTheme.status, 200);

  // Add custom section to Page Builder draft -> confirm invisible to public until published
  const addSec = await dispatch("POST", "/api/v1/admin/pages/home-dashboard/sections", {
    token: "tok-content",
    body: { title: "Draft Banner Only", sectionType: "banner" },
  });
  assert.equal(addSec.status, 201);

  const pubPagesBefore = await (await dispatch("GET", "/api/v1/cms/pages")).json();
  const homeBefore = pubPagesBefore.pages.find((p) => p.slug === "home-dashboard");
  assert.ok(!homeBefore.sections.some((s) => s.title === "Draft Banner Only"), "draft section must not leak to public");

  // Publish page -> visible in /v1/cms/pages
  const pubRes = await dispatch("POST", "/api/v1/admin/pages/home-dashboard/publish", { token: "tok-content", body: {} });
  assert.equal(pubRes.status, 200);

  const pubPagesAfter = await (await dispatch("GET", "/api/v1/cms/pages")).json();
  const homeAfter = pubPagesAfter.pages.find((p) => p.slug === "home-dashboard");
  assert.ok(homeAfter.sections.some((s) => s.title === "Draft Banner Only"));
  assert.equal(pubPagesAfter.designSystem.primaryColor, "#1d4ed8");
});

test("Phase 4 & 5: Learning CRUD, Compiler non-secret guarantees, Media XSS block, CSV export & DB backup", { skip: !DatabaseSync }, async () => {
  const { dispatch } = makeTestHarness();

  // Compiler config must never leak GEMINI_API_KEY
  const compAdmin = await (await dispatch("GET", "/api/v1/admin/compiler-ai", { token: "tok-super" })).json();
  assert.equal(compAdmin.secretStatus.geminiKeyConfigured, true);
  assert.equal(JSON.stringify(compAdmin).includes("test-secret-never-leak"), false);

  // Bulk quiz import + Exam set
  const imp = await dispatch("POST", "/api/v1/admin/quizzes/import", {
    token: "tok-exam",
    body: { questions: [{ subjectCode: "CSE205", question: "Time complexity of binary search?", options: ["O(1)", "O(log n)"], correctIndex: 1, points: 10 }] },
  });
  assert.equal(imp.status, 201);
  const exSet = await dispatch("POST", "/api/v1/admin/exam-sets", {
    token: "tok-exam",
    body: { title: "DSA Finals Mock", subjectCode: "CSE205", durationMinutes: 45, totalMarks: 100 },
  });
  assert.equal(exSet.status, 201);

  // Media security: reject malicious SVG containing <script>, accept clean 1x1 PNG
  const badSvg = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>`).toString("base64");
  const badMed = await dispatch("POST", "/api/v1/admin/media", {
    token: "tok-content",
    body: { filename: "evil.svg", mimeType: "image/svg+xml", base64Data: badSvg },
  });
  assert.equal(badMed.status, 400);

  const png1x1 = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";
  const goodMed = await dispatch("POST", "/api/v1/admin/media", {
    token: "tok-content",
    body: { filename: "pixel.png", mimeType: "image/png", folder: "diagrams", base64Data: png1x1 },
  });
  assert.equal(goodMed.status, 201);
  const medJson = await goodMed.json();
  const served = await dispatch("GET", medJson.asset.public_url);
  assert.equal(served.status, 200);
  assert.equal(served.headers.get("x-content-type-options"), "nosniff");

  // Android remote config + CSV export + Database health & export
  const andUp = await dispatch("PUT", "/api/v1/admin/android", {
    token: "tok-super",
    body: { config: { latestVersionName: "1.3.0", latestVersionCode: 21, welcomeTagline: "Updated APK Notice" } },
  });
  assert.equal(andUp.status, 200);

  const csvRes = await dispatch("GET", "/api/v1/admin/analytics/export.csv?type=users", { token: "tok-super" });
  assert.equal(csvRes.status, 200);
  const csvText = await csvRes.text();
  assert.ok(csvText.includes("student@tracelab.dev"));

  const dbExp = await dispatch("GET", "/api/v1/admin/database/export", { token: "tok-super" });
  assert.equal(dbExp.status, 200);
  const dump = await dbExp.json();
  assert.equal(JSON.stringify(dump).includes("test-secret-never-leak"), false);
});

test("Phase 2/4 security: server grading, spaced revision, daily rewards, auth/rate limits, CORS and opt-in leaderboard", { skip: !DatabaseSync }, async () => {
  const { rawDb, db } = makeTestHarness();
  await ensurePhase1Schema(db);

  const now = new Date().toISOString();
  const today = now.slice(0, 10);
  rawDb.prepare(
    "INSERT INTO quiz_questions (id, subject_code, unit_index, question, options_json, correct_index, explanation, points, created_at) VALUES (?, 'CSE205', 0, 'Server graded?', ?, 1, 'Server explanation', 10, ?)"
  ).run("q-sec-1", JSON.stringify(["No", "Yes"]), now);
  rawDb.prepare(
    "INSERT INTO daily_gems (id, active_date, title, category, summary, points, created_at) VALUES (?, ?, 'Today gem', 'Test', 'Safe summary', 15, ?)"
  ).run("gem-today", today, now);
  rawDb.prepare(
    "INSERT INTO daily_problems (id, active_date, title, subject_code, difficulty, statement, starter_code, hints_json, sample_io_json, hidden_tests_json, points, created_at) VALUES (?, ?, 'Add numbers', 'CSE205', 'Easy', 'Add two numbers', 'int main(){}', '[]', '', ?, 30, ?)"
  ).run("dp-today", today, JSON.stringify([{ input: "1 2", expected: "3" }]), now);

  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url, options = {}) => {
    const href = String(url);
    if (href.includes("/auth/v1/user")) {
      const token = new Headers(options.headers).get("authorization") || "";
      if (token.includes("tok-student")) {
        return new Response(JSON.stringify({
          id: "u_student",
          email: "student@tracelab.dev",
          email_confirmed_at: now,
          user_metadata: { full_name: "Student A" },
        }), { status: 200, headers: { "content-type": "application/json" } });
      }
      return new Response(JSON.stringify({ message: "invalid" }), { status: 401 });
    }
    if (href === "https://wandbox.org/api/compile.json") {
      return new Response(JSON.stringify({ status: "0", program_output: "3\n" }), { status: 200, headers: { "content-type": "application/json" } });
    }
    return new Response(JSON.stringify({ error: "unexpected_mock_fetch" }), { status: 500 });
  };

  try {
    const env = {
      DB: db,
      ASSETS: { fetch: async () => new Response("ok") },
      ADMIN_PASSCODE: "test-passcode-123",
      GEMINI_API_KEY: "test-secret-never-leak",
    };

    const request = (method, pathname, { token, body, origin, passcode } = {}) => {
      const headers = new Headers();
      if (token) headers.set("authorization", `Bearer ${token}`);
      if (body !== undefined) headers.set("content-type", "application/json");
      if (origin) headers.set("origin", origin);
      if (passcode) headers.set("x-admin-passcode", passcode);
      return new Request(`https://tracelab.test${pathname}`, {
        method,
        headers,
        body: body !== undefined ? JSON.stringify(body) : undefined,
      });
    };

    const corsRes = await tracelabWorker.fetch(request("GET", "/v1/quizzes", { origin: "https://evil.example" }), env);
    assert.equal(corsRes.status, 200);
    assert.equal(corsRes.headers.get("access-control-allow-origin"), null);

    const quizGet = await (await tracelabWorker.fetch(request("GET", "/v1/quizzes"), env)).json();
    assert.equal(Object.hasOwn(quizGet.questions[0], "correctIndex"), false);
    assert.equal(Object.hasOwn(quizGet.questions[0], "explanation"), false);

    const revisionAnon = await tracelabWorker.fetch(request("GET", "/v1/quizzes/revision"), env);
    assert.equal(revisionAnon.status, 401);

    const wrongAttempt = await tracelabWorker.fetch(request("POST", "/v1/quizzes/attempt", {
      token: "tok-student",
      body: { subjectCode: "CSE205", answers: [{ questionId: "q-sec-1", selectedIndex: 0 }] },
    }), env);
    assert.equal(wrongAttempt.status, 201);
    rawDb.prepare("UPDATE weak_topic_attempts SET next_review_at = ? WHERE user_id = ? AND question_id = ?")
      .run(new Date(Date.now() - 1000).toISOString(), "u_student", "q-sec-1");

    const revisionRes = await tracelabWorker.fetch(request("GET", "/v1/quizzes/revision", { token: "tok-student" }), env);
    assert.equal(revisionRes.status, 200);
    const revisionJson = await revisionRes.json();
    assert.equal(revisionJson.questions[0].id, "q-sec-1");
    assert.equal(Object.hasOwn(revisionJson.questions[0], "correctIndex"), false);

    const quizAttempt = await tracelabWorker.fetch(request("POST", "/v1/quizzes/attempt", {
      token: "tok-student",
      body: { subjectCode: "CSE205", answers: [{ questionId: "q-sec-1", selectedIndex: 1 }] },
    }), env);
    const quizJson = await quizAttempt.json();
    assert.equal(quizAttempt.status, 201);
    assert.equal(quizJson.score, 1);
    assert.equal(quizJson.pointsEarned, 10);
    const revisionAfterMastery = await (await tracelabWorker.fetch(request("GET", "/v1/quizzes/revision", { token: "tok-student" }), env)).json();
    assert.equal(revisionAfterMastery.questions.length, 0);

    const quizRepeat = await (await tracelabWorker.fetch(request("POST", "/v1/quizzes/attempt", {
      token: "tok-student",
      body: { subjectCode: "CSE205", answers: [{ questionId: "q-sec-1", selectedIndex: 1 }] },
    }), env)).json();
    assert.equal(quizRepeat.pointsEarned, 0);

    const compileAnon = await tracelabWorker.fetch(request("POST", "/v1/compile", {
      body: { compiler: "g++-head", code: "int main(){}" },
    }), env);
    assert.equal(compileAnon.status, 401);

    const gemWrong = await tracelabWorker.fetch(request("POST", "/v1/daily-gem/claim", {
      token: "tok-student",
      body: { gemId: "gem-wrong" },
    }), env);
    assert.equal(gemWrong.status, 404);

    const gemToday = await tracelabWorker.fetch(request("POST", "/v1/daily-gem/claim", {
      token: "tok-student",
      body: { gemId: "gem-today" },
    }), env);
    assert.equal(gemToday.status, 201);

    const problemPass = await tracelabWorker.fetch(request("POST", "/v1/daily-problem/submit", {
      token: "tok-student",
      body: { problemId: "dp-today", language: "cpp", code: "int main(){return 0;}" },
    }), env);
    const problemJson = await problemPass.json();
    assert.equal(problemPass.status, 201);
    assert.equal(problemJson.passed, true);
    assert.equal(problemJson.testResults[0].passed, true);

    const leaderboardOptIn = await tracelabWorker.fetch(request("PUT", "/v1/profile/leaderboard", {
      token: "tok-student",
      body: { enabled: true, displayName: "Student Scholar" },
    }), env);
    assert.equal(leaderboardOptIn.status, 200);
    const leaderboard = await (await tracelabWorker.fetch(request("GET", "/v1/leaderboard"), env)).json();
    assert.ok(leaderboard.leaderboard.some((entry) => entry.displayName === "Student Scholar"));

    let passcodeLimited = null;
    for (let i = 0; i < 6; i += 1) {
      passcodeLimited = await tracelabWorker.fetch(request("GET", "/v1/admin/overview", {
        passcode: "wrong-passcode",
      }), env);
    }
    assert.equal(passcodeLimited.status, 429);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
