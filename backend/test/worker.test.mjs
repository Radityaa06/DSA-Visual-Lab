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
import { handlePublicApiV2 } from "../workers/tracelab/src/course-api-v2.js";
import { handleUserApiV2 } from "../workers/tracelab/src/user-api-v2.js";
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
  // Bootstrap all D1 migrations in lexical order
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
  let lastPasswordResetEmail = null;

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
      () => handlePublicApiV2(req, env, pathClean, { json, staticCourses }),
      () => handleUserApiV2(req, env, pathClean, { json, identity, ensureUserProfile, readBody }),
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
        () => handleAdminPhase1(req, env, url, pathClean, actor, {
          json,
          readBody,
          courses: staticCourses,
          topics: staticTopics,
          getPlatformSettings,
          sendPasswordReset: async (email) => { lastPasswordResetEmail = email; },
        }),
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

  return { dispatch, rawDb, db, getLastPasswordResetEmail: () => lastPasswordResetEmail };
}

test("Dashboard feature availability is applied to website remote config", { skip: !DatabaseSync }, async () => {
  const { rawDb, db } = makeTestHarness();
  const now = new Date().toISOString();
  rawDb.prepare("INSERT INTO platform_settings (key, value_json, updated_at) VALUES (?, ?, ?)").run(
    "websiteConfig",
    JSON.stringify({ featureFlags: { exams: true, compiler: false } }),
    now,
  );
  rawDb.prepare("INSERT INTO platform_settings (key, value_json, updated_at) VALUES (?, ?, ?)").run(
    "dashboard_settings",
    JSON.stringify({ featureFlags: { exams: false, compiler: true, notes: false } }),
    now,
  );

  const response = await tracelabWorker.fetch(
    new Request("https://tracelab.test/api/v1/remote-config?target=website"),
    { DB: db, ASSETS: { fetch: async () => new Response(null, { status: 404 }) } },
  );
  assert.equal(response.status, 200);
  const settings = await response.json();
  assert.equal(settings.websiteConfig.featureFlags.exams, false);
  assert.equal(settings.websiteConfig.featureFlags.compiler, true);
  assert.equal(settings.websiteConfig.featureFlags.notes, false);
  assert.equal(settings.websiteConfig.featureFlags.labs, true);
});

test("Admin can publish website maintenance mode without changing Android config", { skip: !DatabaseSync }, async () => {
  const { db } = makeTestHarness();
  const response = await tracelabWorker.fetch(new Request("https://tracelab.test/api/v1/admin/settings", {
    method: "PUT",
    headers: {
      "content-type": "application/json",
      "x-admin-passcode": "test-passcode-123",
    },
    body: JSON.stringify({
      websiteConfig: {
        maintenanceMode: true,
        maintenanceMessage: "Scheduled maintenance is in progress.",
      },
    }),
  }), { DB: db, ADMIN_PASSCODE: "test-passcode-123" });

  assert.equal(response.status, 200);
  const settingsResponse = await tracelabWorker.fetch(
    new Request("https://tracelab.test/api/v1/settings"),
    { DB: db },
  );
  const settings = await settingsResponse.json();
  assert.equal(settings.websiteConfig.maintenanceMode, true);
  assert.equal(settings.websiteConfig.maintenanceMessage, "Scheduled maintenance is in progress.");
  assert.equal(settings.androidConfig.maintenanceMode, false);
});

test("Worker serves the React student app at root and keeps full legacy lessons accessible", { skip: !DatabaseSync }, async () => {
  const { db } = makeTestHarness();
  const forwardedPaths = [];
  const env = {
    DB: db,
    ASSETS: {
      fetch: async (request) => {
        const url = new URL(request.url);
        forwardedPaths.push(url.pathname + url.search);
        return new Response(url.pathname + url.search);
      },
    },
  };
  const rootResponse = await tracelabWorker.fetch(new Request("https://tracelab.test/?home=1", {
    headers: { accept: "text/html" },
  }), env);
  assert.equal(await rootResponse.text(), "/react/?home=1");

  const lessonResponse = await tracelabWorker.fetch(new Request(
    "https://tracelab.test/classic.html?course=CSE205&unit=0&topic=0&tab=Learn",
    { headers: { accept: "text/html" } },
  ), env);
  assert.equal(await lessonResponse.text(), "/?course=CSE205&unit=0&topic=0&tab=Learn&legacy=1");
  const legacyIndexResponse = await tracelabWorker.fetch(new Request(
    "https://tracelab.test/index.html?course=CSE205&unit=0&topic=0&tab=Learn",
    { headers: { accept: "text/html" } },
  ), env);
  assert.equal(await legacyIndexResponse.text(), "/?course=CSE205&unit=0&topic=0&tab=Learn&legacy=1");
  assert.deepEqual(forwardedPaths, [
    "/react/?home=1",
    "/?course=CSE205&unit=0&topic=0&tab=Learn&legacy=1",
    "/?course=CSE205&unit=0&topic=0&tab=Learn&legacy=1",
  ]);
});

test("API v2 course catalog reads published D1 curriculum with a stable envelope", { skip: !DatabaseSync }, async () => {
  const { dispatch, rawDb, db } = makeTestHarness();

  const listRes = await dispatch("GET", "/api/v2/courses");
  assert.equal(listRes.status, 200);
  const list = await listRes.json();
  assert.equal(list.meta.apiVersion, 2);
  assert.equal(list.data.length, 7);
  assert.equal(list.data.reduce((sum, course) => sum + course.topicCount, 0), 471);

  const workerResponse = await tracelabWorker.fetch(
    new Request("https://tracelab.test/api/v2/courses"),
    { DB: db, ASSETS: { fetch: async () => new Response(null, { status: 404 }) } },
  );
  assert.equal(workerResponse.status, 200);
  assert.equal((await workerResponse.json()).meta.apiVersion, 2);

  rawDb.prepare("UPDATE courses SET title = ? WHERE subject_code = ?").run("Updated from D1", "CSE205");
  rawDb.prepare(
    `INSERT INTO courses (id, subject_code, title, status)
     VALUES ('draft-course', 'CSE999', 'Unpublished course', 'draft')`
  ).run();
  const cse205UnitId = rawDb.prepare(
    "SELECT id FROM course_units WHERE course_id = ? AND unit_index = ?"
  ).get("crs_cse205", 0).id;
  rawDb.prepare(
    `INSERT INTO course_topics
       (id, course_id, unit_id, unit_index, topic_index, topic_key, title, status)
     VALUES ('draft-topic', 'crs_cse205', ?, 0, 999, 'draft-0', 'Unpublished topic', 'draft')`
  ).run(cse205UnitId);

  const publicListAfterDraft = await dispatch("GET", "/api/v2/courses");
  const publicCoursesAfterDraft = (await publicListAfterDraft.json()).data;
  assert.equal(publicCoursesAfterDraft.length, 7);
  assert.equal(publicCoursesAfterDraft.some((course) => course.subjectCode === "CSE999"), false);

  const detailsRes = await dispatch("GET", "/api/v2/courses/CSE205");
  assert.equal(detailsRes.status, 200);
  const details = await detailsRes.json();
  assert.equal(details.meta.apiVersion, 2);
  assert.equal(details.data.displayName, "Updated from D1");
  assert.equal(details.data.units.length, 6);
  assert.equal(details.data.topicCount, 69);
  assert.equal(details.data.units[0].topics.length, 18);
  assert.equal(details.data.units[0].topics[0].title, "Basic concepts and notations");

  const missingRes = await dispatch("GET", "/api/v2/courses/UNKNOWN");
  assert.equal(missingRes.status, 404);
  assert.equal((await missingRes.json()).error.code, "course_not_found");

  const methodRes = await dispatch("POST", "/api/v2/courses");
  assert.equal(methodRes.status, 405);
});

test("API v2 profile and learning state migrate legacy data and stay compatible", { skip: !DatabaseSync }, async () => {
  const { dispatch, rawDb } = makeTestHarness();
  const unauthenticated = await dispatch("GET", "/api/v2/me");
  assert.equal(unauthenticated.status, 401);
  assert.equal((await unauthenticated.json()).error.code, "authentication_required");

  const profileRes = await dispatch("GET", "/api/v2/me", { token: "tok-student" });
  assert.equal(profileRes.status, 200);
  const profile = await profileRes.json();
  assert.equal(profile.meta.apiVersion, 2);
  assert.equal(profile.data.profile.userId, "u_student");

  const originalState = {
    theme: "dark",
    progress: { CSE205: ["0-0", "0-2"] },
    bookmarks: [{ code: "CSE205", i: 0, j: 0, name: "Basic concepts and notations" }],
    lastTopic: { code: "CSE205", i: 0, j: 2, name: "Omega notation" },
  };
  const legacyUpdatedAt = "2026-12-14T10:00:00.000Z";
  rawDb.prepare(
    "INSERT INTO user_state (user_id, state_json, updated_at) VALUES (?, ?, ?)"
  ).run("u_student", JSON.stringify(originalState), legacyUpdatedAt);

  const migratedRes = await dispatch("GET", "/api/v2/me/learning-state", { token: "tok-student" });
  assert.equal(migratedRes.status, 200);
  const migrated = (await migratedRes.json()).data.state;
  assert.equal(migrated.theme, "dark");
  assert.deepEqual(migrated.progress.CSE205, ["0-0", "0-2"]);
  assert.equal(migrated.bookmarks[0].name, "Basic concepts and notations");
  assert.equal(migrated.lastTopic.name, "Omega notation");

  const putRes = await dispatch("PUT", "/api/v2/me/learning-state", {
    token: "tok-student",
    body: {
      progress: { CSE205: ["0-0", "0-1"] },
      bookmarks: [{ code: "CSE205", i: 0, j: 1, name: "Time and space complexity" }],
      lastTopic: null,
    },
  });
  assert.equal(putRes.status, 200);
  const updated = (await putRes.json()).data.state;
  assert.equal(updated.theme, "dark");
  assert.deepEqual(updated.progress.CSE205, ["0-0", "0-1"]);
  assert.equal(updated.bookmarks[0].name, "Time and space complexity");
  assert.equal(updated.lastTopic, null);
  assert.equal(
    rawDb.prepare("SELECT COUNT(*) AS n FROM member_topic_progress WHERE user_id = ?").get("u_student").n,
    2,
  );

  const mirroredRow = rawDb.prepare("SELECT state_json, updated_at FROM user_state WHERE user_id = ?").get("u_student");
  const legacyClientUpdate = {
    theme: "light",
    progress: { CSE205: ["0-3"] },
    bookmarks: [],
    lastTopic: { code: "CSE205", i: 0, j: 3, name: "Theta notation" },
  };
  rawDb.prepare("UPDATE user_state SET state_json = ? WHERE user_id = ?")
    .run(JSON.stringify(legacyClientUpdate), "u_student");
  const compatibleRes = await dispatch("GET", "/api/v2/me/learning-state", { token: "tok-student" });
  const compatibleState = (await compatibleRes.json()).data.state;
  assert.equal(compatibleState.theme, "light");
  assert.deepEqual(compatibleState.progress.CSE205, ["0-3"]);
  assert.equal(compatibleState.lastTopic.name, "Theta notation");
  assert.equal(
    rawDb.prepare("SELECT COUNT(*) AS n FROM member_topic_progress WHERE user_id = ?").get("u_student").n,
    1,
  );

  const otherUserRes = await dispatch("GET", "/api/v2/me/learning-state", { token: "tok-content" });
  const otherUserState = (await otherUserRes.json()).data.state;
  assert.deepEqual(otherUserState.progress, {});

  rawDb.prepare(
    "INSERT INTO user_state (user_id, state_json, updated_at) VALUES (?, ?, ?)"
  ).run("u_support", "{invalid-json", legacyUpdatedAt);
  const invalidLegacyRes = await dispatch("GET", "/api/v2/me/learning-state", { token: "tok-support" });
  assert.equal(invalidLegacyRes.status, 409);
  assert.equal(
    rawDb.prepare("SELECT state_json FROM user_state WHERE user_id = ?").get("u_support").state_json,
    "{invalid-json",
  );

  const badPatchRes = await dispatch("PUT", "/api/v2/me/learning-state", {
    token: "tok-student",
    body: { progress: { CSE205: ["not-a-topic-key"] } },
  });
  assert.equal(badPatchRes.status, 400);
});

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

test("Admin access tools send reset links, apply timed restrictions, and flag unusual activity for review", { skip: !DatabaseSync }, async () => {
  const { dispatch, rawDb, db, getLastPasswordResetEmail } = makeTestHarness();
  const now = new Date().toISOString();
  rawDb.prepare(
    "INSERT INTO user_profiles (user_id, email, full_name, role, points, created_at, updated_at) VALUES (?, ?, ?, ?, 0, ?, ?)"
  ).run("u_super", "owner@tracelab.dev", "Owner Admin", "super_admin", now, now);

  const resetStudent = await dispatch("POST", "/api/v1/admin/users/u_student/password-reset", { token: "tok-support" });
  assert.equal(resetStudent.status, 200);
  assert.equal(getLastPasswordResetEmail(), "student@tracelab.dev");
  const resetAdmin = await dispatch("POST", "/api/v1/admin/users/u_content/password-reset", { token: "tok-support" });
  assert.equal(resetAdmin.status, 200);
  assert.equal(getLastPasswordResetEmail(), "editor@tracelab.dev");
  const resetSuper = await dispatch("POST", "/api/v1/admin/users/u_super/password-reset", { token: "tok-support" });
  assert.equal(resetSuper.status, 403);

  const restrictedUntil = new Date(Date.now() + 60 * 60 * 1000).toISOString();
  const restrict = await dispatch("PATCH", "/api/v1/admin/users/u_student", {
    token: "tok-support",
    body: { isRestricted: true, restrictedReason: "Reviewing repeated submissions", restrictedUntil },
  });
  assert.equal(restrict.status, 200);
  assert.equal((await restrict.json()).restrictedUntil, restrictedUntil);
  assert.equal(rawDb.prepare("SELECT restricted_until FROM user_profiles WHERE user_id = ?").get("u_student").restricted_until, restrictedUntil);

  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (input, init) => {
    if (String(input).includes("/auth/v1/user")) {
      return new Response(JSON.stringify({
        id: "u_student",
        email: "student@tracelab.dev",
        email_confirmed_at: now,
        user_metadata: { full_name: "Student A" },
      }), { headers: { "content-type": "application/json" } });
    }
    return originalFetch(input, init);
  };
  let restrictedStateUpdate;
  try {
    restrictedStateUpdate = await tracelabWorker.fetch(new Request("https://tracelab.test/api/v1/state", {
      method: "PUT",
      headers: { authorization: "Bearer tok-student", "content-type": "application/json" },
      body: JSON.stringify({ theme: "dark" }),
    }), { DB: db });
  } finally {
    globalThis.fetch = originalFetch;
  }
  assert.equal(restrictedStateUpdate.status, 403);
  assert.equal((await restrictedStateUpdate.json()).error, "account_restricted");

  const invalidExpiry = await dispatch("PATCH", "/api/v1/admin/users/u_student", {
    token: "tok-support",
    body: { isRestricted: true, restrictedUntil: "not-a-date" },
  });
  assert.equal(invalidExpiry.status, 400);

  for (let i = 0; i < 5; i++) {
    rawDb.prepare(
      "INSERT INTO quiz_attempts (id, user_id, subject_code, score, total, points_earned, created_at) VALUES (?, ?, 'CSE205', 1, 1, 1, ?)"
    ).run(`review-quiz-${i}`, "u_student", new Date(Date.now() - i * 30_000).toISOString());
  }
  const reviewResponse = await dispatch("GET", "/api/v1/admin/activity-reviews", { token: "tok-super" });
  assert.equal(reviewResponse.status, 200);
  const reviewData = await reviewResponse.json();
  assert.equal(reviewData.reviews.length, 1);
  assert.equal(reviewData.reviews[0].signalType, "rapid_quiz_attempts");
  assert.equal(reviewData.reviews[0].evidence.eventCount, 5);

  const markedReviewed = await dispatch("PATCH", `/api/v1/admin/activity-reviews/${reviewData.reviews[0].id}`, {
    token: "tok-support",
    body: { status: "reviewed" },
  });
  assert.equal(markedReviewed.status, 200);
  const emptyQueue = await dispatch("GET", "/api/v1/admin/activity-reviews", { token: "tok-super" });
  assert.deepEqual((await emptyQueue.json()).reviews, []);

  const userDirectory = await dispatch("GET", "/api/v1/admin/users?status=restricted", { token: "tok-support" });
  assert.equal(userDirectory.status, 200);
  assert.equal((await userDirectory.json()).users[0].restrictedUntil, restrictedUntil);

  const searchedDirectory = await dispatch("GET", "/api/v1/admin/users?q=student", { token: "tok-support" });
  assert.equal(searchedDirectory.status, 200);
  assert.equal((await searchedDirectory.json()).users[0].userId, "u_student");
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

    const localCorsRes = await tracelabWorker.fetch(
      request("GET", "/api/v2/courses", { origin: "http://127.0.0.1:5173" }),
      env,
    );
    assert.equal(localCorsRes.status, 200);
    assert.equal(localCorsRes.headers.get("access-control-allow-origin"), "http://127.0.0.1:5173");

    const profileV2 = await tracelabWorker.fetch(
      request("GET", "/api/v2/me", {
        token: "tok-student",
        origin: "http://127.0.0.1:5173",
      }),
      env,
    );
    assert.equal(profileV2.status, 200);
    assert.equal((await profileV2.json()).data.profile.userId, "u_student");

    const checkinGet = await tracelabWorker.fetch(
      request("GET", "/v1/checkin", { token: "tok-student" }),
      env,
    );
    const checkinBefore = await checkinGet.json();
    assert.equal(checkinGet.status, 200);
    assert.equal(checkinBefore.checkedToday, false);
    assert.equal(checkinBefore.today, today);
    const checkinPost = await tracelabWorker.fetch(
      request("POST", "/v1/checkin", { token: "tok-student" }),
      env,
    );
    const checkinResult = await checkinPost.json();
    assert.equal(checkinPost.status, 201);
    assert.equal(checkinResult.pointsEarned, 15);
    assert.equal(checkinResult.streakDays, 1);
    const repeatedCheckin = await tracelabWorker.fetch(
      request("POST", "/v1/checkin", { token: "tok-student" }),
      env,
    );
    assert.equal(repeatedCheckin.status, 200);
    assert.equal((await repeatedCheckin.json()).alreadyCheckedIn, true);

    const dailyProblemGet = await tracelabWorker.fetch(
      request("GET", "/v1/daily-problem"),
      env,
    );
    assert.equal(dailyProblemGet.status, 200);
    assert.equal((await dailyProblemGet.json()).problem.title, "Add numbers");
    const dailyGemGet = await tracelabWorker.fetch(
      request("GET", "/v1/daily-gem"),
      env,
    );
    assert.equal(dailyGemGet.status, 200);
    assert.equal((await dailyGemGet.json()).gem.id, "gem-today");
    const interviewGet = await tracelabWorker.fetch(
      request("GET", "/v1/interview-questions"),
      env,
    );
    assert.equal(interviewGet.status, 200);
    assert.ok(Array.isArray((await interviewGet.json()).questions));
    const promptsGet = await tracelabWorker.fetch(
      request("GET", "/v1/prompts"),
      env,
    );
    assert.equal(promptsGet.status, 200);
    assert.ok(Array.isArray((await promptsGet.json()).prompts));

    const defaultVisualizerRes = await tracelabWorker.fetch(
      request("GET", "/v1/visualizers/CSE205/0-0"),
      env,
    );
    const defaultVisualizer = await defaultVisualizerRes.json();
    assert.equal(defaultVisualizerRes.status, 200);
    assert.equal(defaultVisualizer.configured, false);
    assert.equal(defaultVisualizer.isEnabled, true);

    rawDb.prepare(
      `INSERT INTO visualizer_configs
       (id, subject_code, topic_key, title, description, instructions,
        example_inputs_json, default_values_json, step_explanations_json,
        walkthrough_json, speed_presets_json, is_enabled, is_visible, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      "viz_cse205_0_0",
      "CSE205",
      "0-0",
      "Configured trace",
      "A topic-specific trace",
      "Follow each frame.",
      JSON.stringify(["3, 2, 1"]),
      JSON.stringify({ array: [3, 2, 1] }),
      JSON.stringify(["Read", "Trace", "Review"]),
      JSON.stringify(["Frame one", "Frame two"]),
      JSON.stringify([0.5, 1, 2]),
      1,
      1,
      "published",
    );
    const configuredVisualizerRes = await tracelabWorker.fetch(
      request("GET", "/v1/visualizers/CSE205/0-0"),
      env,
    );
    const configuredVisualizer = await configuredVisualizerRes.json();
    assert.equal(configuredVisualizerRes.status, 200);
    assert.equal(configuredVisualizer.configured, true);
    assert.equal(configuredVisualizer.title, "Configured trace");
    assert.deepEqual(configuredVisualizer.exampleInputs, ["3, 2, 1"]);
    assert.deepEqual(configuredVisualizer.walkthrough, ["Frame one", "Frame two"]);
    const quizGet = await (await tracelabWorker.fetch(request("GET", "/v1/quizzes"), env)).json();
    assert.equal(Object.hasOwn(quizGet.questions[0], "correctIndex"), false);
    assert.equal(Object.hasOwn(quizGet.questions[0], "explanation"), false);

    const settingsRes = await tracelabWorker.fetch(
      request("GET", "/v1/settings"),
      env,
    );
    const websiteSettings = await settingsRes.json();
    assert.equal(settingsRes.status, 200);
    assert.ok(Array.isArray(websiteSettings.examDates));
    assert.ok(websiteSettings.examDates.length > 0);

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
    assert.equal(revisionJson.questions[0].explanation, "Server explanation");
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

    const compilerConfigRes = await tracelabWorker.fetch(
      request("GET", "/v1/compiler-ai/config"),
      env,
    );
    const compilerConfig = await compilerConfigRes.json();
    assert.equal(compilerConfigRes.status, 200);
    assert.equal(compilerConfig.compilerEnabled, true);
    assert.ok(compilerConfig.supportedLanguages.some((language) => language.id === "python"));
    assert.equal(Object.hasOwn(compilerConfig, "secretStatus"), false);

    const compileAuthed = await tracelabWorker.fetch(
      request("POST", "/v1/compile", {
        token: "tok-student",
        body: { compiler: "g++-head", code: "int main(){}", stdin: "1 2" },
      }),
      env,
    );
    const compileResult = await compileAuthed.json();
    assert.equal(compileAuthed.status, 200, JSON.stringify(compileResult));
    assert.equal(compileResult.program_output, "3\n");

    const aiAssist = await tracelabWorker.fetch(
      request("POST", "/v1/ai/assist", {
        token: "tok-student",
        body: { language: "cpp", code: "int main(){}", prompt: "Explain the entry point" },
      }),
      env,
    );
    const aiResult = await aiAssist.json();
    assert.equal(aiAssist.status, 200);
    assert.equal(aiResult.provider, "tracelab-built-in-analyzer");
    assert.match(aiResult.reply, /TraceLab Studio Code Analysis/);
    assert.equal(JSON.stringify(aiResult).includes("test-secret-never-leak"), false);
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
