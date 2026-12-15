import catalogData from "../../data/courses.json" with { type: "json" };
import {
  ensurePhase1Schema,
  loadRolePermissions,
  profileHasPermission,
  resolveAdminActor,
  recordAuditLog,
  createRevision,
  handleAdminPhase1,
} from "./src/admin-core.js";
import { handlePublicPhase2, handleAdminPhase2 } from "./src/admin-cms.js";
import { handlePublicPhase3, handleAdminPhase3 } from "./src/admin-pages.js";
import { handlePublicPhase4, handleAdminPhase4, getCompilerAiConfig, logCompilerAiUsage } from "./src/admin-learning.js";
import { handlePublicPhase5, handleAdminPhase5, runDueScheduledPublications } from "./src/admin-platform.js";
import { handlePublicPhase6, handleAdminPhase6, ensurePhase6Schema } from "./src/admin-intelligence.js";
import { handlePublicApiV2 } from "./src/course-api-v2.js";
import { handleUserApiV2 } from "./src/user-api-v2.js";

const SUPABASE_URL = "https://lwzujhuudtdjhccqgtik.supabase.co";
const SUPABASE_KEY = "sb_publishable_lweMy-MyUON0v-Yo36lZ3A_1vWFXYdy";
const OWNER_EMAILS = new Set(["jyothiradithya6675@gmail.com"]);

const DEFAULT_SEMESTERS = [
  {
    id: "sem-1",
    label: "Semester 1 · Core Foundations",
    subtitle: "Procedural thinking, C memory model & foundational problem solving",
    courses: ["CSE101"],
  },
  {
    id: "sem-2",
    label: "Semester 2 · Object-Oriented & Web Foundations",
    subtitle: "C++ classes & templates, Python scripting & full-stack web engineering",
    courses: ["CSE202", "CSE326", "INT108"],
  },
  {
    id: "sem-3",
    label: "Semester 3 · Algorithms, Java & Databases",
    subtitle: "Data structures, algorithmic efficiency, Java systems & relational DBMS",
    courses: ["CSE205", "CSE310", "INT306"],
  },
];

const DEFAULT_EXAM_DATES = [
  { id: "ex-mte", title: "Mid-Term Examination (MTE)", code: "ALL", date: "2027-03-10", weightage: "20% · Units 1–3" },
  { id: "ex-ete", title: "End-Term Examination (ETE)", code: "ALL", date: "2027-05-12", weightage: "50% · Units 1–6" },
  { id: "ex-lab", title: "Practical & Viva Assessment", code: "CSE205", date: "2027-04-28", weightage: "Live Trace & Coding" },
];

const DEFAULT_WEBSITE_CONFIG = {
  maintenanceMode: false,
  maintenanceMessage: "TraceLab is undergoing scheduled maintenance. Please check back shortly.",
  maintenanceStartsAt: "",
  maintenanceEndsAt: "",
  readOnlyMode: false,
  readOnlyMessage: "TraceLab is temporarily read-only while we apply a platform update.",
  signupDisabled: false,
  heroBadge: "BRIGHT DAYLIGHT CS STUDIO · OPEN TO STUDENTS",
  heroTitle: "",
  heroSubtitle: "Master 7 core Computer Science courses through visual traces, timed exam mocks, live compilation + AI tutoring, and collaborative notes.",
  featureFlags: {
    notes: true,
    exams: true,
    compiler: true,
    labs: true,
    daily: true,
    interview: true,
    vault: true,
    collabNotes: true,
    walkthrough: true,
  },
  featureModes: {
    overview: "on",
    conceptFlow: "on",
    studyNotes: "on",
    exams: "on",
    compiler: "on",
    daily: "on",
    interview: "on",
    promptVault: "on",
    labs: "on",
  },
  featureMessages: {},
  courseModes: {
    CSE205: "on", CSE202: "on", CSE310: "on", CSE326: "on",
    INT108: "on", INT306: "on", CSE101: "on",
  },
  courseMessages: {},
};

const DEFAULT_ANDROID_CONFIG = {
  maintenanceMode: false,
  maintenanceMessage: "TraceLab Mobile is updating. Please check for an updated APK release shortly.",
  maintenanceStartsAt: "",
  maintenanceEndsAt: "",
  bannerText: "",
  welcomeTagline: "471 topics in vibrant visual clarity. Study anywhere with live Admin sync.",
  latestVersionCode: 40,
  latestVersionName: "1.2.30",
  forceUpdate: false,
  apkUrl: "https://github.com/Radityaa06/DSA-Visual-Lab/releases/latest",
  featureFlags: {
    courses: true,
    studio: true,
    notes: true,
    quizzes: true,
  },
};

const courses = Array.isArray(catalogData.courses) ? catalogData.courses : [];
const byCode = new Map(courses.map((course) => [course.subjectCode.toUpperCase(), course]));
const topics = courses.flatMap((course) =>
  course.units.flatMap((unit) =>
    unit.topics.map((topicName, topicIndex) => ({
      subjectCode: course.subjectCode,
      displayName: course.displayName,
      unitIndex: unit.unitIndex,
      unitTitle: unit.title,
      topicIndex,
      topicName,
    }))
  )
);

let schemaReady = false;

function corsHeaders(request) {
  const origin = (request.headers.get("origin") || "").trim();
  const allowedOrigins = new Set([
    "http://localhost",
    "http://localhost:3000",
    "http://localhost:5173",
    "http://127.0.0.1",
    "http://127.0.0.1:3000",
    "http://127.0.0.1:4000",
    "http://127.0.0.1:5173",
    "https://tracelab.jyothiradithya6675.workers.dev",
    "https://dsa-visual-lab.pages.dev",
    "https://appassets.androidplatform.net",
    "capacitor://localhost",
    "ionic://localhost",
    "null",
  ]);
  if (origin.startsWith("https://") && origin.endsWith(".pages.dev")) allowedOrigins.add(origin);
  const allowedOrigin = allowedOrigins.has(origin) ? origin : "";
  return {
    ...(allowedOrigin ? { "access-control-allow-origin": allowedOrigin } : {}),
    "access-control-allow-methods": "GET, PUT, POST, PATCH, DELETE, OPTIONS",
    "access-control-allow-headers": "content-type, authorization",
    "access-control-max-age": "86400",
    "vary": "Origin",
  };
}

function json(data, status = 200, request = null, extra = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
      "referrer-policy": "strict-origin-when-cross-origin",
      ...(request ? corsHeaders(request) : {}),
      ...extra,
    },
  });
}

async function ensureSchema(db) {
  if (!db) return;
  if (schemaReady) return;
  {
    const stmts = [
      `CREATE TABLE IF NOT EXISTS user_state (user_id TEXT PRIMARY KEY NOT NULL, state_json TEXT NOT NULL, updated_at TEXT NOT NULL)`,
      `CREATE TABLE IF NOT EXISTS user_profiles (user_id TEXT PRIMARY KEY NOT NULL, email TEXT, full_name TEXT, avatar_url TEXT, role TEXT NOT NULL DEFAULT 'student', points INTEGER NOT NULL DEFAULT 0, streak_days INTEGER NOT NULL DEFAULT 0, last_checkin_date TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL)`,
      `CREATE TABLE IF NOT EXISTS notifications (id TEXT PRIMARY KEY NOT NULL, title TEXT NOT NULL, body TEXT NOT NULL, kind TEXT NOT NULL DEFAULT 'announcement', link TEXT, target_user_id TEXT, created_by TEXT, is_active INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL)`,
      `CREATE TABLE IF NOT EXISTS notification_reads (user_id TEXT NOT NULL, notification_id TEXT NOT NULL, read_at TEXT NOT NULL, PRIMARY KEY (user_id, notification_id))`,
      `CREATE TABLE IF NOT EXISTS daily_checkins (user_id TEXT NOT NULL, checkin_date TEXT NOT NULL, points_awarded INTEGER NOT NULL, streak_day INTEGER NOT NULL, created_at TEXT NOT NULL, PRIMARY KEY (user_id, checkin_date))`,
      `CREATE TABLE IF NOT EXISTS daily_problems (id TEXT PRIMARY KEY NOT NULL, active_date TEXT UNIQUE NOT NULL, title TEXT NOT NULL, subject_code TEXT NOT NULL DEFAULT 'CSE205', difficulty TEXT NOT NULL DEFAULT 'Medium', statement TEXT NOT NULL, starter_code TEXT, hints_json TEXT, sample_io_json TEXT, points INTEGER NOT NULL DEFAULT 30, created_at TEXT NOT NULL)`,
      `CREATE TABLE IF NOT EXISTS daily_problem_submissions (user_id TEXT NOT NULL, problem_id TEXT NOT NULL, language TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'solved', points_awarded INTEGER NOT NULL DEFAULT 0, submitted_at TEXT NOT NULL, PRIMARY KEY (user_id, problem_id))`,
      `CREATE TABLE IF NOT EXISTS daily_gems (id TEXT PRIMARY KEY NOT NULL, active_date TEXT UNIQUE NOT NULL, title TEXT NOT NULL, category TEXT NOT NULL DEFAULT 'Algorithm Insight', summary TEXT NOT NULL, code_snippet TEXT, points INTEGER NOT NULL DEFAULT 15, created_at TEXT NOT NULL)`,
      `CREATE TABLE IF NOT EXISTS gem_claims (user_id TEXT NOT NULL, gem_id TEXT NOT NULL, claimed_at TEXT NOT NULL, PRIMARY KEY (user_id, gem_id))`,
      `CREATE TABLE IF NOT EXISTS quiz_questions (id TEXT PRIMARY KEY NOT NULL, subject_code TEXT NOT NULL, unit_index INTEGER DEFAULT 0, question TEXT NOT NULL, options_json TEXT NOT NULL, correct_index INTEGER NOT NULL, explanation TEXT, points INTEGER NOT NULL DEFAULT 10, created_by TEXT, created_at TEXT NOT NULL)`,
      `CREATE TABLE IF NOT EXISTS quiz_attempts (id TEXT PRIMARY KEY NOT NULL, user_id TEXT NOT NULL, subject_code TEXT NOT NULL, score INTEGER NOT NULL, total INTEGER NOT NULL, points_earned INTEGER NOT NULL, created_at TEXT NOT NULL)`,
      `CREATE TABLE IF NOT EXISTS quiz_question_awards (user_id TEXT NOT NULL, question_id TEXT NOT NULL, points_awarded INTEGER NOT NULL, awarded_at TEXT NOT NULL, PRIMARY KEY (user_id, question_id))`,
      `CREATE TABLE IF NOT EXISTS weak_topic_attempts (user_id TEXT NOT NULL, question_id TEXT NOT NULL, subject_code TEXT NOT NULL, topic_key TEXT NOT NULL DEFAULT '', wrong_count INTEGER NOT NULL DEFAULT 1, last_wrong_at TEXT NOT NULL, next_review_at TEXT NOT NULL, mastered INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (user_id, question_id))`,
      `CREATE TABLE IF NOT EXISTS collaborative_notes (id TEXT PRIMARY KEY NOT NULL, subject_code TEXT NOT NULL, topic_key TEXT NOT NULL, topic_name TEXT NOT NULL, author_id TEXT NOT NULL, author_name TEXT NOT NULL, title TEXT NOT NULL, content TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'approved', upvotes INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL, updated_at TEXT NOT NULL)`,
      `CREATE TABLE IF NOT EXISTS note_votes (user_id TEXT NOT NULL, note_id TEXT NOT NULL, PRIMARY KEY (user_id, note_id))`,
      `CREATE TABLE IF NOT EXISTS prompt_templates (id TEXT PRIMARY KEY NOT NULL, category TEXT NOT NULL, kind TEXT NOT NULL, subject_code TEXT, title TEXT NOT NULL, description TEXT, content TEXT NOT NULL, tags TEXT, is_featured INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL)`,
      `CREATE TABLE IF NOT EXISTS platform_settings (key TEXT PRIMARY KEY NOT NULL, value_json TEXT NOT NULL, updated_at TEXT NOT NULL)`,
    ];
    for (const sql of stmts) {
      await db.prepare(sql).run();
    }
    try { await db.prepare("ALTER TABLE notifications ADD COLUMN target_platform TEXT NOT NULL DEFAULT 'all'").run(); } catch {}
    await ensurePhase1Schema(db);

    const notifCount = await db.prepare("SELECT COUNT(*) AS cnt FROM notifications").first();
    if (!notifCount || Number(notifCount.cnt) === 0) {
      const now = new Date().toISOString();
      await db
        .prepare(
          "INSERT INTO notifications (id, title, body, kind, link, target_user_id, created_by, is_active, created_at) VALUES (?, ?, ?, ?, ?, NULL, ?, 1, ?)"
        )
        .bind(
          "notif-welcome-v1",
          "Welcome to TraceLab Studio",
          "Sign in to earn daily check-in XP, sync progress across devices, receive live exam alerts, and unlock collaborative notes.",
          "announcement",
          "#tlCourseHome",
          "system",
          now
        )
        .run();
    }
  }
  schemaReady = true;
}

async function identity(request) {
  const auth = request.headers.get("authorization") || "";
  if (!auth.startsWith("Bearer ")) return null;
  const response = await fetch(SUPABASE_URL + "/auth/v1/user", {
    headers: { apikey: SUPABASE_KEY, authorization: auth, accept: "application/json" },
  });
  if (!response.ok) return null;
  const user = await response.json();
  return typeof user.id === "string" ? user : null;
}

async function sendPasswordReset(email) {
  const redirect = new URL("/admin", "https://tracelab.jyothiradithya6675.workers.dev");
  redirect.searchParams.set("recovery", "1");
  const response = await fetch(
    SUPABASE_URL + "/auth/v1/recover?redirect_to=" + encodeURIComponent(redirect.toString()),
    {
      method: "POST",
      headers: {
        apikey: SUPABASE_KEY,
        "content-type": "application/json",
        accept: "application/json",
      },
      body: JSON.stringify({ email }),
    }
  );
  if (!response.ok) throw new Error("supabase_auth_status_" + response.status);
}

function ownerEmailSet(env) {
  const set = new Set(OWNER_EMAILS);
  if (typeof env?.ADMIN_EMAILS === "string") {
    env.ADMIN_EMAILS.split(",").forEach((e) => {
      const clean = e.trim().toLowerCase();
      if (clean) set.add(clean);
    });
  }
  return set;
}

function isVerifiedEmailUser(user) {
  return !!(
    user?.email_confirmed_at ||
    user?.confirmed_at ||
    user?.email_confirmed ||
    user?.email_verified ||
    user?.identities?.some((identity) => identity?.identity_data?.email_verified)
  );
}

async function ensureUserProfile(db, env, user) {
  const now = new Date().toISOString();
  const email = (user.email || "").trim().toLowerCase();
  const fullName =
    (user.user_metadata?.full_name || user.user_metadata?.name || email.split("@")[0] || "TraceLab Student").slice(0, 80);
  const avatarUrl = user.user_metadata?.avatar_url || null;
  const isOwner = isVerifiedEmailUser(user) && ownerEmailSet(env).has(email);

  const existing = await db.prepare("SELECT * FROM user_profiles WHERE user_id = ?").bind(user.id).first();
  if (!existing) {
    const role = isOwner ? "super_admin" : "student";
    await db
      .prepare(
        "INSERT INTO user_profiles (user_id, email, full_name, avatar_url, role, points, streak_days, last_checkin_date, last_active_at, is_restricted, created_at, updated_at) VALUES (?, ?, ?, ?, ?, 0, 0, NULL, ?, 0, ?, ?)"
      )
      .bind(user.id, email, fullName, avatarUrl, role, now, now, now)
      .run();
    const roleMeta = await loadRolePermissions(db, role);
    return {
      userId: user.id,
      email,
      fullName,
      avatarUrl,
      role,
      roleKey: roleMeta.roleKey,
      permissions: roleMeta.permissions,
      isAdmin: role !== "student",
      isSuperAdmin: role === "super_admin",
      isRestricted: false,
      points: 0,
      streakDays: 0,
      lastCheckinDate: null,
      createdAt: now,
      updatedAt: now,
    };
  }

  const emailAdmin = ownerEmailSet(env).has(email);
  const nextRole = isOwner
    ? "super_admin"
    : emailAdmin
      ? "student"
      : (existing.role === "admin" ? "super_admin" : existing.role || "student");
  const lastTouch = existing.last_active_at || "";
  const shouldTouch = !lastTouch || (Date.now() - Date.parse(lastTouch) > 5 * 60 * 1000);
  if (existing.email !== email || existing.full_name !== fullName || existing.role !== nextRole || shouldTouch) {
    await db
      .prepare("UPDATE user_profiles SET email = ?, full_name = ?, avatar_url = ?, role = ?, last_active_at = ?, updated_at = ? WHERE user_id = ?")
      .bind(email, fullName || existing.full_name, avatarUrl || existing.avatar_url, nextRole, now, now, user.id)
      .run();
  }
  const roleMeta = await loadRolePermissions(db, nextRole);
  const restrictionExpired = existing.restricted_until && existing.restricted_until <= now;
  if (restrictionExpired) {
    await db.prepare("UPDATE user_profiles SET is_restricted = 0, restricted_reason = NULL, restricted_until = NULL WHERE user_id = ?")
      .bind(user.id)
      .run();
  }
  const isRestricted = Number(existing.is_restricted || 0) === 1 && !restrictionExpired && !isOwner;
  return {
    userId: existing.user_id,
    email: email || existing.email,
    fullName: fullName || existing.full_name,
    avatarUrl: avatarUrl || existing.avatar_url,
    role: nextRole,
    roleKey: roleMeta.roleKey,
    permissions: isRestricted ? [] : roleMeta.permissions,
    isAdmin: !isRestricted && nextRole !== "student",
    isSuperAdmin: !isRestricted && (nextRole === "super_admin" || roleMeta.permissions.includes("*")),
    isRestricted,
    restrictedReason: existing.restricted_reason || null,
    restrictedUntil: restrictionExpired ? null : existing.restricted_until || null,
    points: Number(existing.points || 0),
    streakDays: Number(existing.streak_days || 0),
    lastCheckinDate: existing.last_checkin_date || null,
    createdAt: existing.created_at,
    updatedAt: now,
  };
}

async function getPlatformSettings(db) {
  const rows = await db.prepare("SELECT key, value_json FROM platform_settings").all();
  const map = new Map((rows.results || []).map((r) => [r.key, r.value_json]));
  let semesters = DEFAULT_SEMESTERS;
  let examDates = DEFAULT_EXAM_DATES;
  let banner = null;
  let websiteConfig = { ...DEFAULT_WEBSITE_CONFIG };
  let androidConfig = { ...DEFAULT_ANDROID_CONFIG };
  try { if (map.has("semesters")) semesters = JSON.parse(map.get("semesters")); } catch {}
  try { if (map.has("examDates")) examDates = JSON.parse(map.get("examDates")); } catch {}
  try { if (map.has("banner")) banner = JSON.parse(map.get("banner")); } catch {}
  try {
    if (map.has("websiteConfig")) {
      const parsed = JSON.parse(map.get("websiteConfig"));
      const featureModes = { ...DEFAULT_WEBSITE_CONFIG.featureModes, ...(parsed?.featureModes || {}) };
      const legacyModeKeys = {
        exams: "exams", compiler: "compiler", daily: "daily", interview: "interview",
        promptVault: "vault", conceptFlow: "walkthrough", studyNotes: "collabNotes",
      };
      for (const [modeKey, legacyKey] of Object.entries(legacyModeKeys)) {
        if (!parsed?.featureModes || parsed.featureModes[modeKey] === undefined) {
          if (parsed?.featureFlags?.[legacyKey] === false) featureModes[modeKey] = "off";
        }
      }
      websiteConfig = {
        ...DEFAULT_WEBSITE_CONFIG,
        ...parsed,
        featureFlags: { ...DEFAULT_WEBSITE_CONFIG.featureFlags, ...(parsed?.featureFlags || {}) },
        featureModes,
        featureMessages: { ...(parsed?.featureMessages || {}) },
        courseModes: { ...DEFAULT_WEBSITE_CONFIG.courseModes, ...(parsed?.courseModes || {}) },
        courseMessages: { ...(parsed?.courseMessages || {}) },
      };
    }
  } catch {}
  try {
    if (map.has("dashboard_settings")) {
      const dashboardSettings = JSON.parse(map.get("dashboard_settings"));
      websiteConfig = {
        ...websiteConfig,
        featureFlags: { ...websiteConfig.featureFlags, ...(dashboardSettings?.featureFlags || {}) },
      };
    }
  } catch {}
  try {
    if (map.has("androidConfig")) {
      const parsed = JSON.parse(map.get("androidConfig"));
      androidConfig = {
        ...DEFAULT_ANDROID_CONFIG,
        ...parsed,
        featureFlags: { ...DEFAULT_ANDROID_CONFIG.featureFlags, ...(parsed?.featureFlags || {}) },
      };
    }
  } catch {}
  return { semesters, examDates, banner, websiteConfig, androidConfig };
}

function normalizedAccessMode(value) {
  return ["on", "locked", "off"].includes(String(value || "").toLowerCase())
    ? String(value).toLowerCase()
    : "on";
}

function isMaintenanceActive(config = {}, now = Date.now()) {
  if (config.maintenanceMode === true) return true;
  const start = config.maintenanceStartsAt ? Date.parse(config.maintenanceStartsAt) : NaN;
  const end = config.maintenanceEndsAt ? Date.parse(config.maintenanceEndsAt) : NaN;
  return Number.isFinite(start) && now >= start && (!Number.isFinite(end) || now < end);
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[c]));
}

function publicFeatureForPath(path) {
  if (path.startsWith("/v1/exam-sets") || path.startsWith("/v1/quizzes") || path.startsWith("/v1/exams")) return "exams";
  if (path.startsWith("/v1/compiler-ai") || path.startsWith("/v1/compiler") || path.startsWith("/v1/ai-assist")) return "compiler";
  if (path.startsWith("/v1/checkin") || path.startsWith("/v1/daily-problem") || path.startsWith("/v1/daily-gem")) return "daily";
  if (path.startsWith("/v1/interview-questions")) return "interview";
  if (path.startsWith("/v1/prompts")) return "promptVault";
  if (path.startsWith("/v1/visualizers")) return "labs";
  if (path.startsWith("/v1/cms/pages") || path.startsWith("/v1/topic-content") || path.startsWith("/v1/notes")) return "studyNotes";
  return null;
}

function accessModeResponse(mode, label, message, request, json) {
  if (mode === "off") return json({ error: "feature_unavailable", feature: label }, 404, request);
  if (mode === "locked") return json({
    error: "feature_locked",
    feature: label,
    message: message || "This section is temporarily locked by TraceLab administrators.",
  }, 423, request);
  return null;
}

async function readBody(request) {
  const text = await request.text();
  if (text.length > 1024 * 1024) throw new Error("payload_too_large");
  try {
    return text ? JSON.parse(text) : {};
  } catch {
    throw new Error("invalid_json");
  }

  const PUBLIC_COMPILERS = new Set([
    "gcc-head_c",
    "g++-head",
    "clang-head",
    "python-3.12.0",
    "python-head",
    "java-jdk-21",
    "nodejs-head",
  ]);

  const publicApiRateLimits = new Map();

  function consumePublicRateLimit(request, key, limit, windowMs) {
    const identityKey = request.headers.get("cf-connecting-ip") || request.headers.get("x-forwarded-for") || "unknown";
    const bucketKey = `${key}:${identityKey}`;
    const now = Date.now();
    const state = publicApiRateLimits.get(bucketKey);
    if (!state || state.resetAt <= now) {
      publicApiRateLimits.set(bucketKey, { count: 1, resetAt: now + windowMs });
      return { allowed: true, remaining: limit - 1, resetAt: now + windowMs };
    }
    if (state.count >= limit) return { allowed: false, remaining: 0, resetAt: state.resetAt };
    state.count += 1;
    return { allowed: true, remaining: limit - state.count, resetAt: state.resetAt };
  }
}

const PUBLIC_COMPILERS = new Set([
  "gcc-head_c",
  "g++-head",
  "clang-head",
  "python-3.12.0",
  "python-head",
  "java-jdk-21",
  "nodejs-head",
]);

const publicApiRateLimits = new Map();

function consumePublicRateLimit(request, key, limit, windowMs) {
  const identityKey = request.headers.get("cf-connecting-ip") || request.headers.get("x-forwarded-for") || "unknown";
  const bucketKey = `${key}:${identityKey}`;
  const now = Date.now();
  const state = publicApiRateLimits.get(bucketKey);
  if (!state || state.resetAt <= now) {
    publicApiRateLimits.set(bucketKey, { count: 1, resetAt: now + windowMs });
    return { allowed: true, remaining: limit - 1, resetAt: now + windowMs };
  }
  if (state.count >= limit) return { allowed: false, remaining: 0, resetAt: state.resetAt };
  state.count += 1;
  return { allowed: true, remaining: limit - state.count, resetAt: state.resetAt };
}

async function handleApi(request, env, url) {
  const path = url.pathname.replace(/^\/api/, "") || "/";

  if (request.method === "GET" && (path === "/health" || path === "/api/health")) {
    return json(
      { ok: true, service: "tracelab-cloudflare", subjects: courses.length, topics: topics.length, database: "d1" },
      200,
      request
    );
  }

  // Enforce platform controls before early public APIs and phase handlers.
  const isAdminApi = path.startsWith("/v1/admin/");
  const isPublicConfigApi = path === "/v1/settings" || path === "/v1/remote-config" || path === "/v1/me";
  if (!isAdminApi && !isPublicConfigApi && env.DB) {
    await ensureSchema(env.DB);
    const platform = await getPlatformSettings(env.DB);
    const website = platform.websiteConfig || DEFAULT_WEBSITE_CONFIG;
    if (isMaintenanceActive(website)) {
      return json({ error: "maintenance_mode", message: website.maintenanceMessage || "TraceLab is undergoing scheduled maintenance." }, 503, request, { "retry-after": "300" });
    }
    if (website.readOnlyMode && !["GET", "HEAD", "OPTIONS"].includes(request.method)) {
      return json({ error: "platform_read_only", message: website.readOnlyMessage || "TraceLab is temporarily read-only." }, 423, request);
    }
    const feature = publicFeatureForPath(path);
    if (feature) {
      let mode = normalizedAccessMode(website.featureModes?.[feature]);
      const legacyFlag = feature === "promptVault" ? website.featureFlags?.vault :
        feature === "conceptFlow" ? website.featureFlags?.walkthrough :
        feature === "studyNotes" ? website.featureFlags?.collabNotes : website.featureFlags?.[feature];
      if (legacyFlag === false && !website.featureModes?.[feature]) mode = "off";
      const blocked = accessModeResponse(mode, feature, website.featureMessages?.[feature], request, json);
      if (blocked) return blocked;
    }
    const subjectMatchForAccess = path.match(/^\/v1\/subjects\/([A-Za-z0-9_-]+)$/);
    const contentCourseMatch = path.match(/^\/v1\/(?:topic-content|notes|courses)\/([A-Za-z0-9_-]+)/);
    const requestedCourse = (
      subjectMatchForAccess?.[1] ||
      contentCourseMatch?.[1] ||
      url.searchParams.get("course") ||
      url.searchParams.get("subject") ||
      url.searchParams.get("subjectCode") ||
      ""
    ).toUpperCase();
    if (requestedCourse && byCode.has(requestedCourse)) {
      const courseMode = normalizedAccessMode(website.courseModes?.[requestedCourse]);
      const blocked = accessModeResponse(courseMode, requestedCourse, website.courseMessages?.[requestedCourse], request, json);
      if (blocked) return blocked;
    }
  }

  if (request.method === "GET" && path === "/v1/subjects") {
    const settings = env.DB ? await getPlatformSettings(env.DB) : { websiteConfig: DEFAULT_WEBSITE_CONFIG };
    const modes = settings.websiteConfig?.courseModes || {};
    const subjects = courses
      .filter((course) => normalizedAccessMode(modes[course.subjectCode]) !== "off")
      .map((course) => ({
        subjectCode: course.subjectCode,
        displayName: course.displayName,
        unitCount: course.unitCount,
        topicCount: course.topicCount,
        accessMode: normalizedAccessMode(modes[course.subjectCode]),
      }));
    return json({ subjects, count: subjects.length }, 200, request);
  }

  const subjectMatch = path.match(/^\/v1\/subjects\/([A-Za-z0-9_-]+)$/);
  if (request.method === "GET" && subjectMatch) {
    const subject = byCode.get(subjectMatch[1].toUpperCase());
    return subject ? json(subject, 200, request) : json({ error: "subject_not_found" }, 404, request);
  }

  if (request.method === "GET" && path === "/v1/search") {
    const query = (url.searchParams.get("q") || "").trim().toLowerCase();
    const limit = Math.min(50, Math.max(1, Number(url.searchParams.get("limit")) || 20));
    if (!query) return json({ query: "", results: [], count: 0 }, 200, request);
    const settings = env.DB ? await getPlatformSettings(env.DB) : { websiteConfig: DEFAULT_WEBSITE_CONFIG };
    const modes = settings.websiteConfig?.courseModes || {};
    const results = topics
      .filter((item) => normalizedAccessMode(modes[item.subjectCode]) !== "off")
      .filter(
        (item) =>
          item.topicName.toLowerCase().includes(query) ||
          item.subjectCode.toLowerCase().includes(query) ||
          item.unitTitle.toLowerCase().includes(query)
      )
      .slice(0, limit);
    return json({ query, results, count: results.length }, 200, request);
  }

  if (env.DB) await ensureSchema(env.DB);

  const apiV2 = await handlePublicApiV2(request, env, path, { json, staticCourses: courses });
  if (apiV2) return apiV2;

  const userApiV2 = await handleUserApiV2(request, env, path, {
    json,
    identity,
    ensureUserProfile,
    readBody,
  });
  if (userApiV2) return userApiV2;

  const pub2 = await handlePublicPhase2(request, env, path, { json, staticCourses: courses });
  if (pub2) return pub2;

  const pub3 = await handlePublicPhase3(request, env, path, { json });
  if (pub3) return pub3;

  const pub4 = await handlePublicPhase4(request, env, path, { json });
  if (pub4) return pub4;

  const pub5 = await handlePublicPhase5(request, env, path, { json });
  if (pub5) return pub5;

  const pub6 = await handlePublicPhase6(request, env, path, { json, identity, ensureUserProfile, readBody });
  if (pub6) return pub6;

  // Public platform configuration (semesters, exam dates, global banner, website + android configs)
  if (request.method === "GET" && (path === "/v1/settings" || path === "/v1/remote-config")) {
    const settings = await getPlatformSettings(env.DB);
    const target = (url.searchParams.get("target") || "").trim().toLowerCase();
    const notifsRows = target
      ? await env.DB.prepare(
          "SELECT id, title, body, kind, link, target_platform, created_at FROM notifications WHERE is_active = 1 AND target_user_id IS NULL AND (target_platform = 'all' OR target_platform = ?) ORDER BY created_at DESC LIMIT 12"
        )
          .bind(target)
          .all()
      : { results: [] };
    if (target === "android") {
      return json({
        target: "android",
        banner: settings.banner,
        androidConfig: {
          ...settings.androidConfig,
          maintenanceMode: isMaintenanceActive(settings.androidConfig),
        },
        examDates: settings.examDates,
        notifications: notifsRows.results || [],
      }, 200, request);
    }
    if (target === "website") {
      return json({
        target: "website",
        banner: settings.banner,
        semesters: settings.semesters,
        examDates: settings.examDates,
        websiteConfig: settings.websiteConfig,
        notifications: notifsRows.results || [],
      }, 200, request);
    }
    return json(settings, 200, request);
  }

  // Current user profile & role sync
  if (request.method === "GET" && path === "/v1/me") {
    const user = await identity(request);
    if (!user) return json({ error: "authentication_required" }, 401, request);
    const profile = await ensureUserProfile(env.DB, env, user);
    return json({ profile }, 200, request);
  }

  if (request.method === "PUT" && path === "/v1/profile/leaderboard") {
    const user = await identity(request);
    if (!user) return json({ error: "authentication_required" }, 401, request);
    const profile = await ensureUserProfile(env.DB, env, user);
    if (profile.isRestricted) return json({ error: "account_restricted" }, 403, request);
    const body = await readBody(request);
    const enabled = body.enabled === true;
    const name = String(body.displayName || "").trim().replace(/\s+/g, " ").slice(0, 40);
    if (enabled && name.length < 2) return json({ error: "display_name_required", minimumLength: 2 }, 400, request);
    await env.DB.prepare(
      "UPDATE user_profiles SET leaderboard_enabled = ?, leaderboard_name = ?, updated_at = ? WHERE user_id = ?"
    ).bind(enabled ? 1 : 0, enabled ? name : null, new Date().toISOString(), user.id).run();
    return json({ ok: true, leaderboardEnabled: enabled, displayName: enabled ? name : null }, 200, request);
  }

  // Notifications feed
  if (path === "/v1/notifications") {
    if (request.method === "GET") {
      const user = await identity(request);
      const userId = user?.id || null;
      const platform = (url.searchParams.get("platform") || "website").trim().toLowerCase();
      const rows = userId
        ? await env.DB.prepare(
            "SELECT * FROM notifications WHERE is_active = 1 AND (target_user_id IS NULL OR target_user_id = ?) AND (target_platform = 'all' OR target_platform = ?) ORDER BY created_at DESC LIMIT 40"
          )
            .bind(userId, platform)
            .all()
        : await env.DB.prepare(
            "SELECT * FROM notifications WHERE is_active = 1 AND target_user_id IS NULL AND (target_platform = 'all' OR target_platform = ?) ORDER BY created_at DESC LIMIT 40"
          )
            .bind(platform)
            .all();
      let readIds = new Set();
      if (userId) {
        const reads = await env.DB.prepare("SELECT notification_id FROM notification_reads WHERE user_id = ?").bind(userId).all();
        readIds = new Set((reads.results || []).map((r) => r.notification_id));
      }
      const items = (rows.results || []).map((n) => ({
        id: n.id,
        title: n.title,
        body: n.body,
        kind: n.kind,
        link: n.link,
        targetPlatform: n.target_platform || "all",
        createdAt: n.created_at,
        read: readIds.has(n.id),
      }));
      const unreadCount = items.filter((i) => !i.read).length;
      return json({ notifications: items, unreadCount }, 200, request);
    }
    return json({ error: "method_not_allowed" }, 405, request);
  }

  if (request.method === "POST" && path === "/v1/notifications/read") {
    const user = await identity(request);
    if (!user) return json({ error: "authentication_required" }, 401, request);
    const body = await readBody(request);
    const now = new Date().toISOString();
    if (body.all) {
      const rows = await env.DB.prepare(
        "SELECT id FROM notifications WHERE is_active = 1 AND (target_user_id IS NULL OR target_user_id = ?)"
      )
        .bind(user.id)
        .all();
      for (const r of rows.results || []) {
        await env.DB.prepare(
          "INSERT INTO notification_reads (user_id, notification_id, read_at) VALUES (?, ?, ?) ON CONFLICT(user_id, notification_id) DO NOTHING"
        )
          .bind(user.id, r.id, now)
          .run();
      }
      return json({ ok: true }, 200, request);
    }
    if (!body.id) return json({ error: "missing_notification_id" }, 400, request);
    await env.DB.prepare(
      "INSERT INTO notification_reads (user_id, notification_id, read_at) VALUES (?, ?, ?) ON CONFLICT(user_id, notification_id) DO NOTHING"
    )
      .bind(user.id, String(body.id), now)
      .run();
    return json({ ok: true }, 200, request);
  }

  // Existing per-user cloud state sync
  if (path === "/v1/state") {
    const user = await identity(request);
    if (!user) return json({ error: "authentication_required" }, 401, request);
    const profile = await ensureUserProfile(env.DB, env, user);
    if (request.method === "GET") {
      const row = await env.DB.prepare("SELECT state_json, updated_at FROM user_state WHERE user_id = ?")
        .bind(user.id)
        .first();
      let state = { theme: "light", progress: {}, bookmarks: [], lastTopic: null, updatedAt: null };
      if (row?.state_json) {
        try {
          state = { ...state, ...JSON.parse(row.state_json), updatedAt: row.updated_at };
        } catch {}
      }
      return json({ state }, 200, request);
    }
    if (request.method === "PUT" || request.method === "POST") {
      if (profile.isRestricted) return json({ error: "account_restricted", reason: profile.restrictedReason || undefined }, 403, request);
      try {
        const payload = await readBody(request);
        const previous = await env.DB.prepare("SELECT state_json FROM user_state WHERE user_id = ?").bind(user.id).first();
        let oldState = {};
        try {
          oldState = previous?.state_json ? JSON.parse(previous.state_json) : {};
        } catch {}
        const next = {
          theme: payload.theme === "dark" ? "dark" : payload.theme === "light" ? "light" : oldState.theme || "light",
          progress:
            payload.progress && typeof payload.progress === "object" && !Array.isArray(payload.progress)
              ? { ...(oldState.progress || {}), ...payload.progress }
              : oldState.progress || {},
          bookmarks: Array.isArray(payload.bookmarks) ? payload.bookmarks.slice(0, 100) : oldState.bookmarks || [],
          lastTopic: payload.lastTopic !== undefined ? payload.lastTopic : oldState.lastTopic ?? null,
        };
        const now = new Date().toISOString();
        await env.DB.prepare(
          "INSERT INTO user_state (user_id, state_json, updated_at) VALUES (?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET state_json = excluded.state_json, updated_at = excluded.updated_at"
        )
          .bind(user.id, JSON.stringify(next), now)
          .run();
        return json({ ok: true, state: { ...next, updatedAt: now } }, 200, request);
      } catch (error) {
        return json({ error: error.message === "payload_too_large" ? "payload_too_large" : "bad_request" }, 400, request);
      }
    }
    return json({ error: "method_not_allowed" }, 405, request);
  }

  // ── Admin Endpoints ────────────────────────────────────────────────
  if (path.startsWith("/v1/admin")) {
    const actor = await resolveAdminActor(request, env, { identity, ensureUserProfile, ownerEmailSet });
    if (actor.error) return json({ error: actor.error, reason: actor.reason || undefined }, actor.status || 403, request);
    const admin = actor;

    const p1 = await handleAdminPhase1(request, env, url, path, actor, {
      json,
      readBody,
      courses,
      topics,
      getPlatformSettings,
      sendPasswordReset,
    });
    if (p1) return p1;

    const p2 = await handleAdminPhase2(request, env, url, path, actor, {
      json,
      readBody,
      staticCourses: courses,
    });
    if (p2) return p2;

    const p3 = await handleAdminPhase3(request, env, url, path, actor, { json, readBody });
    if (p3) return p3;

    const p4 = await handleAdminPhase4(request, env, url, path, actor, { json, readBody });
    if (p4) return p4;

    const p5 = await handleAdminPhase5(request, env, url, path, actor, {
      json,
      readBody,
      getPlatformSettings,
      defaultAndroidConfig: DEFAULT_ANDROID_CONFIG,
    });
    if (p5) return p5;

    const p6 = await handleAdminPhase6(request, env, url, path, actor, { json, readBody });
    if (p6) return p6;

    if (request.method === "GET" && path === "/v1/admin/overview") {
      const [usersCnt, notifCnt, notesCnt, quizCnt, probCnt, gemsCnt, promptCnt, usersRows, notifRows, settings] =
        await Promise.all([
          env.DB.prepare("SELECT COUNT(*) AS c, COALESCE(SUM(points),0) AS p FROM user_profiles").first(),
          env.DB.prepare("SELECT COUNT(*) AS c FROM notifications WHERE is_active = 1").first(),
          env.DB.prepare("SELECT COUNT(*) AS c FROM collaborative_notes").first(),
          env.DB.prepare("SELECT COUNT(*) AS c FROM quiz_questions").first(),
          env.DB.prepare("SELECT COUNT(*) AS c FROM daily_problems").first(),
          env.DB.prepare("SELECT COUNT(*) AS c FROM daily_gems").first(),
          env.DB.prepare("SELECT COUNT(*) AS c FROM prompt_templates").first(),
          env.DB.prepare(
            "SELECT user_id, email, full_name, role, points, streak_days, last_checkin_date, updated_at FROM user_profiles ORDER BY updated_at DESC LIMIT 100"
          ).all(),
          env.DB.prepare("SELECT * FROM notifications ORDER BY created_at DESC LIMIT 50").all(),
          getPlatformSettings(env.DB),
        ]);
      return json(
        {
          admin,
          counts: {
            users: Number(usersCnt?.c || 0),
            totalPoints: Number(usersCnt?.p || 0),
            notifications: Number(notifCnt?.c || 0),
            notes: Number(notesCnt?.c || 0),
            quizzes: Number(quizCnt?.c || 0),
            problems: Number(probCnt?.c || 0),
            gems: Number(gemsCnt?.c || 0),
            prompts: Number(promptCnt?.c || 0),
          },
          users: usersRows.results || [],
          notifications: notifRows.results || [],
          settings,
        },
        200,
        request
      );
    }

    if (request.method === "POST" && path === "/v1/admin/notifications") {
      if (!profileHasPermission(actor, "notifications:send")) return json({ error: "forbidden_permission", requiredPermission: "notifications:send" }, 403, request);
      const body = await readBody(request);
      const title = String(body.title || "").trim().slice(0, 120);
      const bodyText = String(body.body || "").trim().slice(0, 600);
      const kind = ["announcement", "exam", "reward", "update"].includes(body.kind) ? body.kind : "announcement";
      const targetPlatform = ["all", "website", "android"].includes(body.targetPlatform) ? body.targetPlatform : "all";
      const link = body.link ? String(body.link).trim().slice(0, 200) : null;
      const targetUserId = body.targetUserId ? String(body.targetUserId).trim() : null;
      if (!title || !bodyText) return json({ error: "title_and_body_required" }, 400, request);
      const id = "notif_" + crypto.randomUUID().slice(0, 12);
      const now = new Date().toISOString();
      await env.DB.prepare(
        "INSERT INTO notifications (id, title, body, kind, link, target_user_id, target_platform, created_by, is_active, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?)"
      )
        .bind(id, title, bodyText, kind, link, targetUserId, targetPlatform, admin.email || admin.userId, now)
        .run();
      await recordAuditLog(env.DB, actor, { action: "notification.create", resourceType: "notification", resourceId: id, newValue: { title, kind, targetPlatform } });
      return json({ ok: true, id, targetPlatform }, 201, request);
    }

    const delNotif = path.match(/^\/v1\/admin\/notifications\/([A-Za-z0-9_-]+)$/);
    if (request.method === "DELETE" && delNotif) {
      if (!profileHasPermission(actor, "notifications:send")) return json({ error: "forbidden_permission", requiredPermission: "notifications:send" }, 403, request);
      await env.DB.prepare("DELETE FROM notifications WHERE id = ?").bind(delNotif[1]).run();
      await env.DB.prepare("DELETE FROM notification_reads WHERE notification_id = ?").bind(delNotif[1]).run();
      await recordAuditLog(env.DB, actor, { action: "notification.delete", resourceType: "notification", resourceId: delNotif[1] });
      return json({ ok: true }, 200, request);
    }

    if (request.method === "PUT" && path === "/v1/admin/settings") {
      const body = await readBody(request);
      if (body.androidConfig !== undefined && !profileHasPermission(actor, "android:edit")) return json({ error: "forbidden_permission", requiredPermission: "android:edit" }, 403, request);
      if ((body.semesters !== undefined || body.banner !== undefined || body.websiteConfig !== undefined) && !profileHasPermission(actor, "dashboard:edit")) {
        return json({ error: "forbidden_permission", requiredPermission: "dashboard:edit" }, 403, request);
      }
      const prev = await getPlatformSettings(env.DB);
      const now = new Date().toISOString();
      for (const key of ["semesters", "examDates", "banner", "websiteConfig", "androidConfig"]) {
        if (body[key] !== undefined) {
          await env.DB.prepare(
            "INSERT INTO platform_settings (key, value_json, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at"
          )
            .bind(key, JSON.stringify(body[key]), now)
            .run();
          await createRevision(env.DB, actor, { resourceType: "platform_setting", resourceId: key, status: "published", snapshot: body[key], summary: `Updated ${key}` });
        }
      }
      const updated = await getPlatformSettings(env.DB);
      await recordAuditLog(env.DB, actor, { action: "settings.update", resourceType: "platform_setting", resourceId: Object.keys(body).join(","), previousValue: prev, newValue: updated });
      return json({ ok: true, settings: updated }, 200, request);
    }

    if (request.method === "GET" && path === "/v1/admin/notes") {
      if (!profileHasPermission(actor, "notes:moderate") && !profileHasPermission(actor, "notes:edit")) {
        return json({ error: "forbidden_permission", requiredPermission: "notes:moderate" }, 403, request);
      }
      const rows = await env.DB.prepare(
        "SELECT * FROM collaborative_notes ORDER BY updated_at DESC LIMIT 80"
      ).all();
      return json({ notes: rows.results || [] }, 200, request);
    }

    const adminNoteMatch = path.match(/^\/v1\/admin\/notes\/([A-Za-z0-9_-]+)$/);
    if (adminNoteMatch) {
      if (!profileHasPermission(actor, "notes:moderate")) return json({ error: "forbidden_permission", requiredPermission: "notes:moderate" }, 403, request);
      if (request.method === "PATCH") {
        const body = await readBody(request);
        const status = ["approved", "pending", "hidden"].includes(body.status) ? body.status : "approved";
        await env.DB.prepare("UPDATE collaborative_notes SET status = ?, updated_at = ? WHERE id = ?")
          .bind(status, new Date().toISOString(), adminNoteMatch[1])
          .run();
        await recordAuditLog(env.DB, actor, { action: "note.moderate", resourceType: "collaborative_note", resourceId: adminNoteMatch[1], newValue: { status } });
        return json({ ok: true, status }, 200, request);
      }
      if (request.method === "DELETE") {
        await env.DB.prepare("DELETE FROM collaborative_notes WHERE id = ?").bind(adminNoteMatch[1]).run();
        await env.DB.prepare("DELETE FROM note_votes WHERE note_id = ?").bind(adminNoteMatch[1]).run();
        await recordAuditLog(env.DB, actor, { action: "note.delete", resourceType: "collaborative_note", resourceId: adminNoteMatch[1] });
        return json({ ok: true }, 200, request);
      }
    }

    if (request.method === "POST" && path === "/v1/admin/quizzes") {
      if (!profileHasPermission(actor, "exams:edit")) return json({ error: "forbidden_permission", requiredPermission: "exams:edit" }, 403, request);
      const body = await readBody(request);
      const subjectCode = String(body.subjectCode || "CSE205").trim().toUpperCase();
      const question = String(body.question || "").trim();
      const options = Array.isArray(body.options) ? body.options.map((x) => String(x).trim()).filter(Boolean) : [];
      const correctIndex = Number(body.correctIndex || 0);
      const explanation = String(body.explanation || "").trim();
      const points = Math.max(5, Math.min(100, Number(body.points || 10)));
      if (!question || options.length < 2) return json({ error: "invalid_quiz_question" }, 400, request);
      const id = "quiz_" + crypto.randomUUID().slice(0, 12);
      const now = new Date().toISOString();
      await env.DB.prepare(
        "INSERT INTO quiz_questions (id, subject_code, unit_index, question, options_json, correct_index, explanation, points, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
      )
        .bind(id, subjectCode, Number(body.unitIndex || 0), question, JSON.stringify(options), correctIndex, explanation, points, admin.email || "admin", now)
        .run();
      await recordAuditLog(env.DB, actor, { action: "quiz.create", resourceType: "quiz_question", resourceId: id, newValue: { subjectCode, question } });
      return json({ ok: true, id }, 201, request);
    }

    const delQuiz = path.match(/^\/v1\/admin\/quizzes\/([A-Za-z0-9_-]+)$/);
    if (request.method === "DELETE" && delQuiz) {
      if (!profileHasPermission(actor, "exams:edit")) return json({ error: "forbidden_permission", requiredPermission: "exams:edit" }, 403, request);
      await env.DB.prepare("DELETE FROM quiz_questions WHERE id = ?").bind(delQuiz[1]).run();
      await recordAuditLog(env.DB, actor, { action: "quiz.delete", resourceType: "quiz_question", resourceId: delQuiz[1] });
      return json({ ok: true }, 200, request);
    }

    if (request.method === "POST" && path === "/v1/admin/daily-problem") {
      if (!profileHasPermission(actor, "daily:edit")) return json({ error: "forbidden_permission", requiredPermission: "daily:edit" }, 403, request);
      const body = await readBody(request);
      const activeDate = String(body.activeDate || new Date().toISOString().slice(0, 10)).slice(0, 10);
      const title = String(body.title || "").trim();
      const statement = String(body.statement || "").trim();
      if (!title || !statement) return json({ error: "title_and_statement_required" }, 400, request);
      if (!Array.isArray(body.hiddenTests) || body.hiddenTests.length === 0) {
        return json({ error: "hidden_tests_required" }, 400, request);
      }
      const hiddenTests = body.hiddenTests.slice(0, 20).map((test) => ({
        input: String(test.input ?? test.stdin ?? "").slice(0, 16000),
        expected: String(test.expected ?? test.stdout ?? "").trim().slice(0, 16000),
      })).filter((test) => test.expected);
      if (!hiddenTests.length) return json({ error: "hidden_tests_required" }, 400, request);
      const id = "dp_" + crypto.randomUUID().slice(0, 10);
      const now = new Date().toISOString();
      await env.DB.prepare(
        "INSERT INTO daily_problems (id, active_date, title, subject_code, difficulty, statement, starter_code, hints_json, sample_io_json, hidden_tests_json, points, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(active_date) DO UPDATE SET title=excluded.title, subject_code=excluded.subject_code, difficulty=excluded.difficulty, statement=excluded.statement, starter_code=excluded.starter_code, hints_json=excluded.hints_json, sample_io_json=excluded.sample_io_json, hidden_tests_json=excluded.hidden_tests_json, points=excluded.points"
      )
        .bind(
          id,
          activeDate,
          title,
          String(body.subjectCode || "CSE205").toUpperCase(),
          String(body.difficulty || "Medium"),
          statement,
          String(body.starterCode || ""),
          JSON.stringify(Array.isArray(body.hints) ? body.hints : []),
          String(body.sampleIO || ""),
          JSON.stringify(hiddenTests),
          Math.max(10, Math.min(100, Number(body.points || 30))),
          now
        )
        .run();
      await recordAuditLog(env.DB, actor, { action: "daily_problem.upsert", resourceType: "daily_problem", resourceId: activeDate, newValue: { title, activeDate } });
      return json({ ok: true, id, activeDate }, 201, request);
    }

    if (request.method === "POST" && path === "/v1/admin/daily-gem") {
      if (!profileHasPermission(actor, "daily:edit")) return json({ error: "forbidden_permission", requiredPermission: "daily:edit" }, 403, request);
      const body = await readBody(request);
      const activeDate = String(body.activeDate || new Date().toISOString().slice(0, 10)).slice(0, 10);
      const title = String(body.title || "").trim();
      const summary = String(body.summary || "").trim();
      if (!title || !summary) return json({ error: "title_and_summary_required" }, 400, request);
      const id = "gem_" + crypto.randomUUID().slice(0, 10);
      const now = new Date().toISOString();
      await env.DB.prepare(
        "INSERT INTO daily_gems (id, active_date, title, category, summary, code_snippet, points, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(active_date) DO UPDATE SET title=excluded.title, category=excluded.category, summary=excluded.summary, code_snippet=excluded.code_snippet, points=excluded.points"
      )
        .bind(
          id,
          activeDate,
          title,
          String(body.category || "Algorithm Insight"),
          summary,
          String(body.codeSnippet || ""),
          Math.max(5, Math.min(50, Number(body.points || 15))),
          now
        )
        .run();
      await recordAuditLog(env.DB, actor, { action: "daily_gem.upsert", resourceType: "daily_gem", resourceId: activeDate, newValue: { title, activeDate } });
      return json({ ok: true, id, activeDate }, 201, request);
    }

    if (request.method === "POST" && path === "/v1/admin/prompts") {
      if (!profileHasPermission(actor, "prompts:edit")) return json({ error: "forbidden_permission", requiredPermission: "prompts:edit" }, 403, request);
      const body = await readBody(request);
      const title = String(body.title || "").trim();
      const content = String(body.content || "").trim();
      if (!title || !content) return json({ error: "title_and_content_required" }, 400, request);
      const id = "pr_" + crypto.randomUUID().slice(0, 10);
      const now = new Date().toISOString();
      await env.DB.prepare(
        "INSERT INTO prompt_templates (id, category, kind, subject_code, title, description, content, tags, is_featured, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
      )
        .bind(
          id,
          String(body.category || "DSA & Coding"),
          ["prompt", "template", "chatgpt-code"].includes(body.kind) ? body.kind : "prompt",
          String(body.subjectCode || "ALL").toUpperCase(),
          title,
          String(body.description || ""),
          content,
          String(body.tags || ""),
          body.isFeatured ? 1 : 0,
          now
        )
        .run();
      await recordAuditLog(env.DB, actor, { action: "prompt.create", resourceType: "prompt_template", resourceId: id, newValue: { title } });
      return json({ ok: true, id }, 201, request);
    }

    const delPrompt = path.match(/^\/v1\/admin\/prompts\/([A-Za-z0-9_-]+)$/);
    if (request.method === "DELETE" && delPrompt) {
      if (!profileHasPermission(actor, "prompts:edit")) return json({ error: "forbidden_permission", requiredPermission: "prompts:edit" }, 403, request);
      await env.DB.prepare("DELETE FROM prompt_templates WHERE id = ?").bind(delPrompt[1]).run();
      await recordAuditLog(env.DB, actor, { action: "prompt.delete", resourceType: "prompt_template", resourceId: delPrompt[1] });
      return json({ ok: true }, 200, request);
    }

    return json({ error: "admin_route_not_found" }, 404, request);
  }

  // ── Collaborative Notes ────────────────────────────────────────────
  if (path === "/v1/notes") {
    if (request.method === "GET") {
      const subject = (url.searchParams.get("subject") || "").trim().toUpperCase();
      const topicKey = (url.searchParams.get("topicKey") || "").trim();
      const user = await identity(request);
      const rows =
        subject && topicKey
          ? await env.DB.prepare(
              "SELECT * FROM collaborative_notes WHERE status = 'approved' AND subject_code = ? AND topic_key = ? ORDER BY upvotes DESC, updated_at DESC LIMIT 40"
            )
              .bind(subject, topicKey)
              .all()
          : subject
          ? await env.DB.prepare(
              "SELECT * FROM collaborative_notes WHERE status = 'approved' AND subject_code = ? ORDER BY upvotes DESC, updated_at DESC LIMIT 60"
            )
              .bind(subject)
              .all()
          : await env.DB.prepare(
              "SELECT * FROM collaborative_notes WHERE status = 'approved' ORDER BY upvotes DESC, updated_at DESC LIMIT 60"
            ).all();
      let voted = new Set();
      if (user) {
        const vr = await env.DB.prepare("SELECT note_id FROM note_votes WHERE user_id = ?").bind(user.id).all();
        voted = new Set((vr.results || []).map((r) => r.note_id));
      }
      const notes = (rows.results || []).map((n) => ({
        id: n.id,
        subjectCode: n.subject_code,
        topicKey: n.topic_key,
        topicName: n.topic_name,
        authorId: n.author_id,
        authorName: n.author_name,
        title: n.title,
        content: n.content,
        upvotes: Number(n.upvotes || 0),
        voted: voted.has(n.id),
        canDelete: !!(user && (user.id === n.author_id || ownerEmailSet(env).has((user.email || "").toLowerCase()))),
        createdAt: n.created_at,
        updatedAt: n.updated_at,
      }));
      return json({ notes }, 200, request);
    }
    if (request.method === "POST") {
      const user = await identity(request);
      if (!user) return json({ error: "authentication_required" }, 401, request);
      const profile = await ensureUserProfile(env.DB, env, user);
      if (profile.isRestricted) return json({ error: "account_restricted", reason: profile.restrictedReason || undefined }, 403, request);
      const body = await readBody(request);
      const subjectCode = String(body.subjectCode || "CSE205").trim().toUpperCase();
      const topicKey = String(body.topicKey || "0-0").trim().slice(0, 40);
      const topicName = String(body.topicName || "General Topic").trim().slice(0, 140);
      const title = String(body.title || "").trim().slice(0, 140);
      const content = String(body.content || "").trim().slice(0, 4000);
      if (!title || !content) return json({ error: "title_and_content_required" }, 400, request);
      const id = "note_" + crypto.randomUUID().slice(0, 12);
      const now = new Date().toISOString();
      await env.DB.prepare(
        "INSERT INTO collaborative_notes (id, subject_code, topic_key, topic_name, author_id, author_name, title, content, status, upvotes, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'approved', 0, ?, ?)"
      )
        .bind(id, subjectCode, topicKey, topicName, user.id, profile.fullName, title, content, now, now)
        .run();
      const today = now.slice(0, 10);
      const awarded = await env.DB.prepare(
        "SELECT 1 FROM collaborative_notes WHERE author_id = ? AND substr(created_at, 1, 10) = ? AND id != ? LIMIT 1"
      ).bind(user.id, today, id).first();
      let pointsEarned = 0;
      if (!awarded) {
        await env.DB.prepare("UPDATE user_profiles SET points = points + 10, updated_at = ? WHERE user_id = ?")
          .bind(now, user.id)
          .run();
        pointsEarned = 10;
      }
      return json({ ok: true, id, pointsEarned, dailyCapReached: !!awarded }, 201, request);
    }
    return json({ error: "method_not_allowed" }, 405, request);
  }

  const voteMatch = path.match(/^\/v1\/notes\/([A-Za-z0-9_-]+)\/vote$/);
  if (request.method === "POST" && voteMatch) {
    const user = await identity(request);
    if (!user) return json({ error: "authentication_required" }, 401, request);
    const noteId = voteMatch[1];
    const existing = await env.DB.prepare("SELECT 1 FROM note_votes WHERE user_id = ? AND note_id = ?")
      .bind(user.id, noteId)
      .first();
    if (existing) {
      await env.DB.prepare("DELETE FROM note_votes WHERE user_id = ? AND note_id = ?").bind(user.id, noteId).run();
      await env.DB.prepare("UPDATE collaborative_notes SET upvotes = MAX(0, upvotes - 1) WHERE id = ?").bind(noteId).run();
      return json({ ok: true, voted: false }, 200, request);
    } else {
      await env.DB.prepare("INSERT INTO note_votes (user_id, note_id) VALUES (?, ?)").bind(user.id, noteId).run();
      await env.DB.prepare("UPDATE collaborative_notes SET upvotes = upvotes + 1 WHERE id = ?").bind(noteId).run();
      return json({ ok: true, voted: true }, 200, request);
    }
  }

  const noteMatch = path.match(/^\/v1\/notes\/([A-Za-z0-9_-]+)$/);
  if (request.method === "DELETE" && noteMatch) {
    const user = await identity(request);
    if (!user) return json({ error: "authentication_required" }, 401, request);
    const row = await env.DB.prepare("SELECT author_id FROM collaborative_notes WHERE id = ?").bind(noteMatch[1]).first();
    if (!row) return json({ error: "note_not_found" }, 404, request);
    const profile = await ensureUserProfile(env.DB, env, user);
    if (row.author_id !== user.id && !profile.isAdmin) return json({ error: "forbidden" }, 403, request);
    await env.DB.prepare("DELETE FROM collaborative_notes WHERE id = ?").bind(noteMatch[1]).run();
    await env.DB.prepare("DELETE FROM note_votes WHERE note_id = ?").bind(noteMatch[1]).run();
    return json({ ok: true }, 200, request);
  }

  // ── Exam Center & Quiz Endpoints ───────────────────────────────────
  if (request.method === "GET" && path === "/v1/quizzes") {
    const subject = (url.searchParams.get("subject") || "").trim().toUpperCase();
    const rows =
      subject && subject !== "ALL"
        ? await env.DB.prepare("SELECT * FROM quiz_questions WHERE subject_code = ? ORDER BY created_at DESC LIMIT 60")
            .bind(subject)
            .all()
        : await env.DB.prepare("SELECT * FROM quiz_questions ORDER BY created_at DESC LIMIT 80").all();
    const questions = (rows.results || []).map((q) => {
      let options = [];
      try { options = JSON.parse(q.options_json); } catch {}
      return {
        id: q.id,
        subjectCode: q.subject_code,
        unitIndex: Number(q.unit_index || 0),
        question: q.question,
        options,
        points: Number(q.points || 10),
      };
    });
    return json({ questions }, 200, request);
  }

  if (request.method === "GET" && path === "/v1/quizzes/revision") {
    const user = await identity(request);
    if (!user) return json({ error: "authentication_required" }, 401, request);
    const rows = await env.DB.prepare(
      "SELECT w.*, q.subject_code, q.question, q.options_json, q.explanation, q.points FROM weak_topic_attempts w JOIN quiz_questions q ON q.id = w.question_id WHERE w.user_id = ? AND w.mastered = 0 AND w.next_review_at <= ? ORDER BY w.next_review_at ASC LIMIT 20"
    ).bind(user.id, new Date().toISOString()).all();
    const questions = (rows.results || []).map((row) => {
      let options = [];
      try { options = JSON.parse(row.options_json); } catch {}
      return {
        id: row.question_id,
        subjectCode: row.subject_code,
        question: row.question,
        options,
        explanation: row.explanation || "",
        wrongCount: Number(row.wrong_count || 1),
        nextReviewAt: row.next_review_at,
      };
    });
    return json({ questions }, 200, request);
  }

  if (request.method === "POST" && path === "/v1/quizzes/attempt") {
    const user = await identity(request);
    if (!user) return json({ error: "authentication_required" }, 401, request);
    const profile = await ensureUserProfile(env.DB, env, user);
    if (profile.isRestricted) return json({ error: "account_restricted", reason: profile.restrictedReason || undefined }, 403, request);
    const body = await readBody(request);
    const subjectCode = String(body.subjectCode || "ALL").trim().toUpperCase();
    const answers = Array.isArray(body.answers) ? body.answers.slice(0, 80) : null;
    if (!answers) return json({ error: "answers_required" }, 400, request);
    let score = 0;
    let pointsEarned = 0;
    const results = [];
    for (const answer of answers) {
      const questionId = String(answer?.questionId || "").trim();
      const selectedIndex = Number(answer?.selectedIndex);
      if (!questionId || !Number.isInteger(selectedIndex) || selectedIndex < 0) continue;
      const question = await env.DB.prepare("SELECT * FROM quiz_questions WHERE id = ?").bind(questionId).first();
      if (!question) continue;
      const options = (() => { try { return JSON.parse(question.options_json); } catch { return []; } })();
      if (selectedIndex >= options.length) continue;
      const correct = selectedIndex === Number(question.correct_index);
      if (correct) score += 1;
      results.push({
        questionId,
        correct,
        correctIndex: Number(question.correct_index),
        correctAnswer: options[Number(question.correct_index)] || "",
        explanation: question.explanation || "",
      });
      if (!correct) {
        const current = await env.DB.prepare(
          "SELECT wrong_count FROM weak_topic_attempts WHERE user_id = ? AND question_id = ?"
        ).bind(user.id, questionId).first();
        const wrongCount = Number(current?.wrong_count || 0) + 1;
        const delayDays = [1, 3, 7, 14][Math.min(wrongCount - 1, 3)];
        const nextReview = new Date(Date.now() + delayDays * 86400000).toISOString();
        await env.DB.prepare(
          "INSERT INTO weak_topic_attempts (user_id, question_id, subject_code, topic_key, wrong_count, last_wrong_at, next_review_at, mastered) VALUES (?, ?, ?, ?, ?, ?, ?, 0) ON CONFLICT(user_id, question_id) DO UPDATE SET wrong_count=excluded.wrong_count, last_wrong_at=excluded.last_wrong_at, next_review_at=excluded.next_review_at, mastered=0"
        ).bind(user.id, questionId, String(question.subject_code || subjectCode), String(question.topic_key || ""), wrongCount, new Date().toISOString(), nextReview).run();
      } else {
        await env.DB.prepare(
          "UPDATE weak_topic_attempts SET mastered = 1 WHERE user_id = ? AND question_id = ?"
        ).bind(user.id, questionId).run();
      }
      if (correct) {
        const award = await env.DB.prepare(
          "INSERT OR IGNORE INTO quiz_question_awards (user_id, question_id, points_awarded, awarded_at) VALUES (?, ?, ?, ?)"
        ).bind(user.id, questionId, Number(question.points || 10), new Date().toISOString()).run();
        if (award?.meta?.changes === 1) pointsEarned += Number(question.points || 10);
      }
    }
    pointsEarned = Math.min(250, pointsEarned);
    const total = answers.length;
    const id = "att_" + crypto.randomUUID().slice(0, 12);
    const now = new Date().toISOString();
    await env.DB.prepare(
      "INSERT INTO quiz_attempts (id, user_id, subject_code, score, total, points_earned, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)"
    )
      .bind(id, user.id, subjectCode, score, total, pointsEarned, now)
      .run();
    const newTotal = Number(profile.points || 0) + pointsEarned;
    await env.DB.prepare("UPDATE user_profiles SET points = ?, updated_at = ? WHERE user_id = ?")
      .bind(newTotal, now, user.id)
      .run();
    return json({ ok: true, id, score, total, pointsEarned, totalPoints: newTotal, results }, 201, request);
  }

  if (request.method === "GET" && path === "/v1/leaderboard") {
    const rows = await env.DB.prepare(
      "SELECT leaderboard_name, points, streak_days FROM user_profiles WHERE leaderboard_enabled = 1 AND leaderboard_name IS NOT NULL ORDER BY points DESC, streak_days DESC LIMIT 15"
    ).all();
    return json({
      leaderboard: (rows.results || []).map((row) => ({
        displayName: row.leaderboard_name,
        points: Number(row.points || 0),
        streakDays: Number(row.streak_days || 0),
      })),
    }, 200, request);
  }

  // ── Compiler Proxy (/api/v1/compile) ───────────────────────────────
  if (request.method === "POST" && path === "/v1/compile") {
    try {
      const cfg = await getCompilerAiConfig(env.DB);
      if (cfg.compilerEnabled === false) return json({ error: "compiler_disabled_by_admin" }, 403, request);
      const user = await identity(request);
      if (!user) return json({ error: "authentication_required" }, 401, request);
      const limit = consumePublicRateLimit(request, "compile", 20, 60 * 60 * 1000);
      if (!limit.allowed) return json({ error: "rate_limit_exceeded", retryAfterMs: limit.resetAt - Date.now() }, 429, request);
      const body = await readBody(request);
      if (!body.compiler || typeof body.code !== "string") {
        return json({ error: "missing_compiler_or_code" }, 400, request);
      }
      const compiler = String(body.compiler);
      if (!PUBLIC_COMPILERS.has(compiler)) return json({ error: "compiler_not_allowed", allowedCompilers: [...PUBLIC_COMPILERS] }, 400, request);
      const upstream = await fetch("https://wandbox.org/api/compile.json", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          compiler,
          code: body.code.slice(0, 64 * 1024),
          stdin: typeof body.stdin === "string" ? body.stdin.slice(0, 16 * 1024) : "",
        }),
        signal: AbortSignal.timeout(15000),
      });
      const result = await upstream.json();
      await logCompilerAiUsage(env.DB, { actionType: "compile", language: String(body.compiler), provider: "wandbox", status: upstream.ok ? "ok" : "error" });
      return json(result, upstream.status, request);
    } catch (err) {
      await logCompilerAiUsage(env.DB, { actionType: "compile", status: "error", errorMessage: err.message });
      return json({ error: "compile_upstream_failed", message: err.message }, 502, request);
    }
  }

  // ── AI Code Bot (/api/v1/ai/assist) ────────────────────────────────
  if (request.method === "POST" && path === "/v1/ai/assist") {
    try {
      const cfg = await getCompilerAiConfig(env.DB);
      if (cfg.aiEnabled === false) return json({ error: "ai_assistant_disabled_by_admin" }, 403, request);
      const user = await identity(request);
      if (!user) return json({ error: "authentication_required" }, 401, request);
      const limit = consumePublicRateLimit(request, "ai", 20, 60 * 60 * 1000);
      if (!limit.allowed) return json({ error: "rate_limit_exceeded", retryAfterMs: limit.resetAt - Date.now() }, 429, request);
      const body = await readBody(request);
      const code = String(body.code || "").slice(0, 24000);
      const language = String(body.language || "cpp").slice(0, 30);
      const prompt = String(body.prompt || "Explain this code and check for bugs").slice(0, 2000);
      const stderr = String(body.stderr || "").slice(0, 4000);
      const systemContext =
        `${cfg.systemPromptPrefix || "You are TraceLab AI Bot inside a Computer Science coding studio."}\nLanguage: ${language}\nTask: ${prompt}\n` +
        (stderr ? `Compiler/Runtime Error:\n${stderr}\n` : "") +
        `Code:\n\`\`\`${language}\n${code}\n\`\`\`\n` +
        `Respond concisely with crisp formatting: key explanation, bug fixes (if any), and Time & Space Complexity.`;

      const geminiKey = env?.GEMINI_API_KEY || request.headers.get("x-gemini-key") || "";
      if (geminiKey) {
        try {
          const gRes = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(geminiKey)}`,
            {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({
                contents: [{ parts: [{ text: systemContext }] }],
                generationConfig: { temperature: 0.3, maxOutputTokens: 900 },
              }),
              signal: AbortSignal.timeout(15000),
            }
          );
          if (gRes.ok) {
            const gData = await gRes.json();
            const reply = gData?.candidates?.[0]?.content?.parts?.map((p) => p.text).join("\n").trim();
            if (reply) return json({ reply, provider: "gemini-2.5-flash" }, 200, request);
          }
        } catch {}
      }

      if (env?.AI?.run) {
        try {
          const aiOut = await env.AI.run("@cf/meta/llama-3.1-8b-instruct", {
            messages: [
              { role: "system", content: "You are TraceLab AI Code Assistant. Be clear, accurate, and concise." },
              { role: "user", content: systemContext },
            ],
          });
          if (aiOut?.response) return json({ reply: aiOut.response, provider: "cloudflare-workers-ai" }, 200, request);
        } catch {}
      }

      // Built-in intelligent static code & complexity analyzer fallback
      const lines = code.split(/\r?\n/);
      const loops = (code.match(/\b(for|while)\s*\(/g) || []).length + (code.match(/\bfor\s+\w+\s+in\b/g) || []).length;
      const recursion = (() => {
       const fnMatch = code.match(/\b(?:def|void|int|long|bool|function|static\s+\w+)\s+([A-Za-z_]\w*)\s*\(/);
       if (!fnMatch) return false;
       const name = fnMatch[1];
       return new RegExp(`\\b${name}\\s*\\(`).test(code.slice(code.indexOf(name) + name.length));
      })();
      const hints = [];
      if (stderr) {
        hints.push(`Compiler/Runtime Error Detected:\n• Check syntax near the highlighted line number in stderr: ${stderr.split("\n")[0]}`);
      }
      if ((language === "c" || language === "cpp") && /malloc\s*\(/.test(code) && !/free\s*\(/.test(code)) {
        hints.push("Memory Warning: `malloc()` allocated memory without a matching `free()`.");
      }
      if ((language === "c" || language === "cpp") && /gets\s*\(/.test(code)) {
        hints.push("Safety Warning: Replace unsafe `gets()` with `fgets()` to avoid buffer overflow.");
      }
      if (language === "python" && /def\s+\w+\([^)]*=\s*(\[\]|\{\})/.test(code)) {
        hints.push("Python Pitfall: Mutable default argument (`[]` or `{}`) is shared across function calls; default to `None`.");
      }
      const openBraces = (code.match(/\{/g) || []).length, closeBraces = (code.match(/\}/g) || []).length;
      if (openBraces !== closeBraces && language !== "python") {
        hints.push(`Syntax Check: Mismatched curly braces (${openBraces} '{' vs ${closeBraces} '}').`);
      }
      const complexityGuess = recursion
        ? "Recursive calls detected — check recurrence depth for Time O(b^d) / O(n) & Stack Space O(d)."
        : loops >= 2
        ? `Multiple loops (${loops}) detected — inspect nesting depth: nested loops are typically O(n²), sequential loops remain O(n).`
        : loops === 1
        ? "Single loop detected — typically O(n) linear time and O(1) auxiliary space."
        : "Constant-time statements detected — O(1) unless calling helper library sorts/allocations.";

      const fallbackReply = [
        `### TraceLab Studio Code Analysis (${language.toUpperCase()})`,
        `**Lines:** ${lines.length} · **Loops:** ${loops} · **Recursion:** ${recursion ? "Yes" : "No"}`,
        `**Estimated Complexity:** ${complexityGuess}`,
        hints.length ? `**Diagnostics:**\n${hints.join("\n")}` : "**Diagnostics:** No obvious static syntax or memory red flags detected.",
        "**Next Step:** Run test inputs via the ▶ Run button or set a Gemini API key for generative tutoring.",
      ].join("\n\n");

      return json({ reply: fallbackReply, provider: "tracelab-built-in-analyzer" }, 200, request);
    } catch (err) {
      return json({ error: err.message || "ai_assist_failed" }, 400, request);
    }
  }

  // ── Daily Check-In Points ──────────────────────────────────────────
  if (path === "/v1/checkin") {
    const user = await identity(request);
    if (!user) return json({ error: "authentication_required" }, 401, request);
    const profile = await ensureUserProfile(env.DB, env, user);
    const today = new Date().toISOString().slice(0, 10);
    const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);

    if (request.method === "GET") {
      const history = await env.DB.prepare(
        "SELECT checkin_date, points_awarded, streak_day FROM daily_checkins WHERE user_id = ? ORDER BY checkin_date DESC LIMIT 14"
      )
        .bind(user.id)
        .all();
      const checkedToday = (history.results || []).some((r) => r.checkin_date === today);
      return json(
        {
          today,
          checkedToday,
          streakDays: profile.streakDays,
          points: profile.points,
          history: history.results || [],
        },
        200,
        request
      );
    }

    if (request.method === "POST") {
      if (profile.isRestricted) return json({ error: "account_restricted", reason: profile.restrictedReason || undefined }, 403, request);
      const existing = await env.DB.prepare("SELECT * FROM daily_checkins WHERE user_id = ? AND checkin_date = ?")
        .bind(user.id, today)
        .first();
      if (existing) {
        return json({ ok: true, alreadyCheckedIn: true, points: profile.points, streakDays: profile.streakDays }, 200, request);
      }
      const nextStreak = profile.lastCheckinDate === yesterday ? profile.streakDays + 1 : 1;
      const bonus = Math.min(50, 15 + (nextStreak - 1) * 5);
      const newPoints = profile.points + bonus;
      const now = new Date().toISOString();
      await env.DB.prepare(
        "INSERT INTO daily_checkins (user_id, checkin_date, points_awarded, streak_day, created_at) VALUES (?, ?, ?, ?, ?)"
      )
        .bind(user.id, today, bonus, nextStreak, now)
        .run();
      await env.DB.prepare(
        "UPDATE user_profiles SET points = ?, streak_days = ?, last_checkin_date = ?, updated_at = ? WHERE user_id = ?"
      )
        .bind(newPoints, nextStreak, today, now, user.id)
        .run();
      return json({ ok: true, pointsEarned: bonus, points: newPoints, streakDays: nextStreak, today }, 201, request);
    }
    return json({ error: "method_not_allowed" }, 405, request);
  }

  // ── Daily Problem Algorithm ────────────────────────────────────────
  if (path === "/v1/daily-problem") {
    const today = new Date().toISOString().slice(0, 10);
    const user = await identity(request);
    const row = await env.DB.prepare("SELECT * FROM daily_problems WHERE active_date = ?").bind(today).first();
    let solved = false;
    if (user && row) {
      const sub = await env.DB.prepare("SELECT 1 FROM daily_problem_submissions WHERE user_id = ? AND problem_id = ? AND status = 'solved'")
        .bind(user.id, row.id)
        .first();
      solved = !!sub;
    }
    const publicProblem = row ? {
      id: row.id,
      activeDate: row.active_date,
      title: row.title,
      subjectCode: row.subject_code,
      difficulty: row.difficulty,
      statement: row.statement,
      starterCode: row.starter_code,
      hintsJson: row.hints_json,
      sampleIO: row.sample_io_json,
      points: row.points,
    } : null;
    return json({ problem: publicProblem, solved, today }, 200, request);
  }

  if (request.method === "POST" && path === "/v1/daily-problem/submit") {
    const user = await identity(request);
    if (!user) return json({ error: "authentication_required" }, 401, request);
    const profile = await ensureUserProfile(env.DB, env, user);
    if (profile.isRestricted) return json({ error: "account_restricted", reason: profile.restrictedReason || undefined }, 403, request);
    const body = await readBody(request);
    const problemId = String(body.problemId || "").trim();
    const code = typeof body.code === "string" ? body.code.slice(0, 64 * 1024) : "";
    const language = String(body.language || "cpp").trim().slice(0, 30);
    if (!problemId) return json({ error: "missing_problem_id" }, 400, request);
    if (!code) return json({ error: "code_required" }, 400, request);
    const today = new Date().toISOString().slice(0, 10);
    const problem = await env.DB.prepare("SELECT * FROM daily_problems WHERE id = ? AND active_date = ?").bind(problemId, today).first();
    if (!problem) return json({ error: "problem_not_found_or_not_today" }, 404, request);
    let hiddenTests = [];
    try { hiddenTests = JSON.parse(problem.hidden_tests_json || "[]"); } catch {}
    if (!Array.isArray(hiddenTests) || hiddenTests.length === 0) {
      return json({ error: "hidden_tests_not_configured" }, 409, request);
    }
    const compilerByLanguage = {
      cpp: "g++-head",
      c: "gcc-head_c",
      java: "java-jdk-21",
      python: "python-3.12.0",
      javascript: "nodejs-head",
    };
    const compiler = compilerByLanguage[language.toLowerCase()] || compilerByLanguage.cpp;
    const results = [];
    for (let index = 0; index < hiddenTests.length; index += 1) {
      const test = hiddenTests[index] || {};
      const stdin = String(test.input ?? test.stdin ?? "");
      const expected = String(test.expected ?? test.stdout ?? "").trim();
      try {
        const upstream = await fetch("https://wandbox.org/api/compile.json", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ compiler, code, stdin: stdin.slice(0, 16 * 1024) }),
          signal: AbortSignal.timeout(15000),
        });
        const output = await upstream.json();
        const actual = String(output?.program_output ?? output?.stdout ?? "").trim();
        results.push({ case: index + 1, passed: upstream.ok && actual === expected });
      } catch {
        results.push({ case: index + 1, passed: false });
      }
    }
    const passed = results.every((result) => result.passed);
    if (!passed) {
      await env.DB.prepare(
        "INSERT OR IGNORE INTO daily_problem_submissions (user_id, problem_id, language, status, points_awarded, submitted_at) VALUES (?, ?, ?, 'failed', 0, ?)"
      ).bind(user.id, problemId, language, new Date().toISOString()).run();
      return json({ ok: false, passed: false, testResults: results }, 200, request);
    }
    const existing = await env.DB.prepare("SELECT 1 FROM daily_problem_submissions WHERE user_id = ? AND problem_id = ? AND status = 'solved'")
      .bind(user.id, problemId)
      .first();
    if (existing) return json({ ok: true, alreadySolved: true, points: profile.points }, 200, request);
    const reward = 30;
    const now = new Date().toISOString();
    const newPoints = profile.points + reward;
    await env.DB.prepare(
      "INSERT INTO daily_problem_submissions (user_id, problem_id, language, status, points_awarded, submitted_at) VALUES (?, ?, ?, 'solved', ?, ?) ON CONFLICT(user_id, problem_id) DO UPDATE SET language=excluded.language, status='solved', points_awarded=excluded.points_awarded, submitted_at=excluded.submitted_at"
    )
      .bind(user.id, problemId, language, reward, now)
      .run();
    await env.DB.prepare("UPDATE user_profiles SET points = ?, updated_at = ? WHERE user_id = ?")
      .bind(newPoints, now, user.id)
      .run();
    return json({ ok: true, passed: true, testResults: results, pointsEarned: reward, points: newPoints }, 201, request);
  }

  // ── Daily Gems ─────────────────────────────────────────────────────
  if (path === "/v1/daily-gem") {
    const today = new Date().toISOString().slice(0, 10);
    const user = await identity(request);
    const row = await env.DB.prepare("SELECT * FROM daily_gems WHERE active_date = ?").bind(today).first();
    let claimed = false;
    let totalClaims = 0;
    if (user) {
      const cnt = await env.DB.prepare("SELECT COUNT(*) AS c FROM gem_claims WHERE user_id = ?").bind(user.id).first();
      totalClaims = Number(cnt?.c || 0);
      if (row) {
        const c = await env.DB.prepare("SELECT 1 FROM gem_claims WHERE user_id = ? AND gem_id = ?")
          .bind(user.id, row.id)
          .first();
        claimed = !!c;
      }
    }
    return json({ gem: row || null, claimed, totalClaims, today }, 200, request);
  }

  if (request.method === "POST" && path === "/v1/daily-gem/claim") {
    const user = await identity(request);
    if (!user) return json({ error: "authentication_required" }, 401, request);
    const profile = await ensureUserProfile(env.DB, env, user);
    if (profile.isRestricted) return json({ error: "account_restricted", reason: profile.restrictedReason || undefined }, 403, request);
    const body = await readBody(request);
    const gemId = String(body.gemId || "").trim();
    if (!gemId) return json({ error: "missing_gem_id" }, 400, request);
    const today = new Date().toISOString().slice(0, 10);
    const todaysGem = await env.DB.prepare("SELECT id FROM daily_gems WHERE active_date = ?").bind(today).first();
    if (!todaysGem || todaysGem.id !== gemId) return json({ error: "gem_not_found_or_not_today" }, 404, request);
    const existing = await env.DB.prepare("SELECT 1 FROM gem_claims WHERE user_id = ? AND gem_id = ?")
      .bind(user.id, gemId)
      .first();
    if (existing) return json({ ok: true, alreadyClaimed: true, points: profile.points }, 200, request);
    const reward = 15;
    const now = new Date().toISOString();
    const newPoints = profile.points + reward;
    await env.DB.prepare("INSERT INTO gem_claims (user_id, gem_id, claimed_at) VALUES (?, ?, ?)").bind(user.id, gemId, now).run();
    await env.DB.prepare("UPDATE user_profiles SET points = ?, updated_at = ? WHERE user_id = ?")
      .bind(newPoints, now, user.id)
      .run();
    return json({ ok: true, pointsEarned: reward, points: newPoints }, 201, request);
  }

  // ── Premium Prompts, Templates & ChatGPT Codes Vault ───────────────
  if (request.method === "GET" && path === "/v1/prompts") {
    const rows = await env.DB.prepare("SELECT * FROM prompt_templates ORDER BY is_featured DESC, created_at DESC LIMIT 100").all();
    return json({ prompts: rows.results || [] }, 200, request);
  }

  return json({ error: "not_found" }, 404, request);
}

export default {
  async scheduled(controller, env, ctx) {
    if (!env?.DB) return;
    ctx.waitUntil(runDueScheduledPublications(env.DB).catch(() => ({ processed: 0, failed: 1 })));
  },
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/") || url.pathname === "/health" || url.pathname.startsWith("/v1/")) {
      if (request.method === "OPTIONS") {
        return new Response(null, { status: 204, headers: corsHeaders(request) });
      }
      return handleApi(request, env, url);
    }

    const acceptsHtml = request.method === "GET" &&
      (request.mode === "navigate" || (request.headers.get("accept") || "").includes("text/html"));
    const path = url.pathname || "/";
    const safeAdminAndAuthRoutes = new Set([
      "/admin.html", "/login.html", "/account.html", "/reset-password.html",
      "/password-reset.html", "/auth/callback.html",
    ]);
    if (acceptsHtml && !safeAdminAndAuthRoutes.has(path) && env?.DB) {
      await ensureSchema(env.DB);
      const platform = await getPlatformSettings(env.DB);
      const website = platform.websiteConfig || DEFAULT_WEBSITE_CONFIG;
      if (isMaintenanceActive(website)) {
        const message = escapeHtml(website.maintenanceMessage || "TraceLab is undergoing scheduled maintenance.");
        const page = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>TraceLab · Maintenance</title><style>*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;padding:24px;background:#f3f5fb;color:#172033;font:16px/1.6 Inter,system-ui,sans-serif}.card{max-width:560px;width:100%;padding:38px;border:1px solid #e2e7f0;border-radius:24px;background:#fff;box-shadow:0 24px 70px #18244514}.mark{width:48px;height:48px;border-radius:14px;display:grid;place-items:center;background:#eef2ff;color:#5145df;font-weight:900;font-size:22px}.eyebrow{margin:24px 0 8px;color:#5145df;font-size:11px;font-weight:800;letter-spacing:.14em}.card h1{margin:0 0 8px;font-size:32px;letter-spacing:-.04em}.card p{margin:0;color:#667085}.foot{margin-top:26px;padding-top:18px;border-top:1px solid #edf0f5;color:#98a2b3;font-size:12px}</style><main class="card"><div class="mark">T</div><div class="eyebrow">TRACELAB · SCHEDULED MAINTENANCE</div><h1>We’ll be back shortly.</h1><p>${message}</p><div class="foot">Your learning progress remains saved. Administrator access is still available.</div></main></html>`;
        return new Response(page, { status: 503, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "retry-after": "300" } });
      }
      const notesPath = path.startsWith("/notes/");
      const notesMode = normalizedAccessMode(website.featureModes?.studyNotes);
      if (notesPath && notesMode !== "on") {
        const status = notesMode === "off" ? 404 : 423;
        const noteMessage = escapeHtml(website.featureMessages?.studyNotes || "Study Notes are temporarily locked.");
        return new Response(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>TraceLab · Study Notes</title><body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#f5f6fb;color:#172033;font:16px system-ui"><main style="max-width:520px;padding:36px;border:1px solid #e1e6ef;border-radius:20px;background:#fff"><small style="color:#5b55df;font-weight:800;letter-spacing:.12em">TRACELAB · STUDY NOTES</small><h1>Study Notes ${notesMode === "off" ? "unavailable" : "temporarily locked"}</h1><p>${noteMessage}</p><a href="/">Return to TraceLab</a></main></body></html>`, { status, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
      }
      const noteCourseCode = notesPath
        ? [...byCode.keys()].find((code) => new RegExp("^/notes/" + code + "(?:[-./]|$)", "i").test(path)) || ""
        : "";
      const courseCode = (url.searchParams.get("course") || noteCourseCode || "").toUpperCase();
      if (courseCode && website.courseModes?.[courseCode]) {
        const courseMode = normalizedAccessMode(website.courseModes[courseCode]);
        if (courseMode !== "on") {
          const status = courseMode === "off" ? 404 : 423;
          const courseMessage = escapeHtml(website.courseMessages?.[courseCode] || `${courseCode} is temporarily locked by TraceLab administrators.`);
          return new Response(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>TraceLab · Course Access</title><body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#f5f6fb;color:#172033;font:16px system-ui"><main style="max-width:520px;padding:36px;border:1px solid #e1e6ef;border-radius:20px;background:#fff"><small style="color:#5b55df;font-weight:800;letter-spacing:.12em">TRACELAB · COURSE ACCESS</small><h1>${courseMode === "off" ? "Course unavailable" : "Course temporarily locked"}</h1><p>${courseMessage}</p><a href="browse.html">Return to course browser</a></main></body></html>`, { status, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
        }
      }
    }
    if (path === "/classic.html" || path === "/index.html") {
      const legacyUrl = new URL(request.url);
      legacyUrl.pathname = "/";
      legacyUrl.searchParams.set("legacy", "1");
      return env.ASSETS.fetch(new Request(legacyUrl, request));
    }
    if (path === "/" && url.searchParams.get("legacy") !== "1") {
      const studentUrl = new URL(request.url);
      studentUrl.pathname = "/react/";
      return env.ASSETS.fetch(new Request(studentUrl, request));
    }
    return env.ASSETS.fetch(request);
  },
};
