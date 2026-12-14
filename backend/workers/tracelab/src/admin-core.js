// TraceLab Super Admin Studio · Phase 1 Core (RBAC, Audit Logs, Revisions, Command Centre, Users)

export const PERMISSION_CATALOG = [
  { key: "command:view", category: "Core", label: "View Command Centre", desc: "Access dashboard metrics and platform health." },
  { key: "pages:edit", category: "Content", label: "Manage Page Builder", desc: "Edit website pages, sections, and layout drafts." },
  { key: "dashboard:edit", category: "Content", label: "Configure Dashboard", desc: "Edit home cards, navigation labels, and focus presets." },
  { key: "curriculum:edit", category: "Curriculum", label: "Manage Courses & Syllabus", desc: "Create, edit, reorder, and publish courses, units, and topics." },
  { key: "notes:edit", category: "Curriculum", label: "Manage Notes Studio", desc: "Author, preview, and publish structured topic notes." },
  { key: "notes:moderate", category: "Moderation", label: "Moderate Student Notes & Discussions", desc: "Review collaborative notes and course discussions; approve, hide, or reject flagged submissions." },
  { key: "visualizers:edit", category: "Curriculum", label: "Manage Visualizers & Labs", desc: "Configure interactive visualizer metadata and defaults." },
  { key: "exams:edit", category: "Assessments", label: "Manage Exams & Quizzes", desc: "Create/edit MCQs, exam sets, schedules, and view results." },
  { key: "compiler:edit", category: "Platform", label: "Manage Compiler & AI", desc: "Configure languages, starter snippets, AI prompts, and limits." },
  { key: "daily:edit", category: "Assessments", label: "Manage Daily Learning", desc: "Schedule Daily Problems, Daily Gems, and Interview Q&As." },
  { key: "prompts:edit", category: "Content", label: "Manage Prompt Vault", desc: "Create, edit, feature, and curate Prompt Vault entries." },
  { key: "users:view", category: "Users", label: "View User Directory", desc: "Inspect registered student accounts and activity." },
  { key: "users:xp", category: "Users", label: "Adjust User XP", desc: "Grant or revoke XP points with audit logging." },
  { key: "users:roles", category: "Access", label: "Assign Roles & RBAC", desc: "Change user roles and role permission matrices." },
  { key: "users:restrict", category: "Users", label: "Restrict / Restore Accounts", desc: "Suspend or restore access for student/staff accounts." },
  { key: "notifications:send", category: "Comms", label: "Send Notifications", desc: "Publish website and Android targeted notifications." },
  { key: "design:edit", category: "Platform", label: "Manage Design System", desc: "Edit palette, typography, radii, and preview theme presets." },
  { key: "android:edit", category: "Platform", label: "Manage Android Remote Config", desc: "Control Android version notices, banners, and feature flags." },
  { key: "media:edit", category: "Content", label: "Manage Media Library", desc: "Upload, organize, replace, and delete R2 media assets." },
  { key: "analytics:view", category: "Core", label: "View Analytics & CSV Export", desc: "Inspect engagement metrics and download CSV reports." },
  { key: "db:health", category: "Platform", label: "Database & Maintenance", desc: "Inspect DB health, backups, imports, and maintenance locks." },
  { key: "audit:view", category: "Core", label: "View Audit Logs & Revisions", desc: "Inspect administrative action logs and version history." },
  { key: "revisions:restore", category: "Core", label: "Restore Previous Revisions", desc: "Roll back drafts or published records from revision history." },
];

export const DEFAULT_ROLES = [
  {
    roleKey: "super_admin",
    label: "Super Admin",
    description: "Unrestricted control over every module, RBAC policy, publishing, and database backups.",
    permissions: ["*"],
    hierarchyLevel: 100,
  },
  {
    roleKey: "content_admin",
    label: "Content Admin",
    description: "Full editorial control over pages, curriculum, notes, visualizers, prompt vault, and media.",
    permissions: [
      "command:view", "pages:edit", "dashboard:edit", "curriculum:edit",
      "notes:edit", "notes:moderate", "visualizers:edit", "prompts:edit",
      "media:edit", "analytics:view", "revisions:restore", "audit:view",
    ],
    hierarchyLevel: 70,
  },
  {
    roleKey: "exam_admin",
    label: "Exam Admin",
    description: "Manages question banks, timed exam sets, daily problems, daily gems, and interview Q&As.",
    permissions: ["command:view", "exams:edit", "daily:edit", "analytics:view", "revisions:restore", "audit:view"],
    hierarchyLevel: 60,
  },
  {
    roleKey: "moderator",
    label: "Moderator",
    description: "Moderates student collaborative notes, sends platform alerts, and handles user restrictions.",
    permissions: ["command:view", "notes:moderate", "notifications:send", "users:view", "users:restrict", "audit:view"],
    hierarchyLevel: 45,
  },
  {
    roleKey: "support_admin",
    label: "Support Admin",
    description: "Assists students with account activity, XP adjustments, account access, and notifications.",
    permissions: ["command:view", "users:view", "users:xp", "users:restrict", "notifications:send", "analytics:view"],
    hierarchyLevel: 35,
  },
  {
    roleKey: "analyst",
    label: "Analyst",
    description: "Read-only access to Command Centre metrics, analytics CSV exports, DB health, and audit logs.",
    permissions: ["command:view", "analytics:view", "db:health", "audit:view"],
    hierarchyLevel: 20,
  },
];

const VALID_PERM_SET = new Set(["*", ...PERMISSION_CATALOG.map((p) => p.key)]);
const ROLE_KEY_SET = new Set(DEFAULT_ROLES.map((r) => r.roleKey));

export async function ensurePhase1Schema(db) {
  const safeAlter = [
    `ALTER TABLE user_profiles ADD COLUMN is_restricted INTEGER NOT NULL DEFAULT 0`,
    `ALTER TABLE user_profiles ADD COLUMN restricted_reason TEXT`,
    `ALTER TABLE user_profiles ADD COLUMN restricted_until TEXT`,
    `ALTER TABLE user_profiles ADD COLUMN last_active_at TEXT`,
    `ALTER TABLE user_profiles ADD COLUMN leaderboard_enabled INTEGER NOT NULL DEFAULT 0`,
    `ALTER TABLE user_profiles ADD COLUMN leaderboard_name TEXT`,
    `ALTER TABLE quiz_questions ADD COLUMN status TEXT DEFAULT 'published'`,
    `ALTER TABLE quiz_questions ADD COLUMN topic_key TEXT DEFAULT ''`,
    `ALTER TABLE daily_problems ADD COLUMN status TEXT DEFAULT 'published'`,
    `ALTER TABLE daily_gems ADD COLUMN status TEXT DEFAULT 'published'`,
    `ALTER TABLE daily_problems ADD COLUMN hidden_tests_json TEXT`,
  ];
  for (const sql of safeAlter) {
    try { await db.prepare(sql).run(); } catch {}
  }

  const ddl = [
    `CREATE TABLE IF NOT EXISTS admin_roles (role_key TEXT PRIMARY KEY NOT NULL, label TEXT NOT NULL, description TEXT NOT NULL, permissions_json TEXT NOT NULL, hierarchy_level INTEGER NOT NULL DEFAULT 10, updated_at TEXT NOT NULL)`,
    `CREATE TABLE IF NOT EXISTS admin_permissions (permission_key TEXT PRIMARY KEY NOT NULL, category TEXT NOT NULL, label TEXT NOT NULL, description TEXT NOT NULL)`,
    `CREATE TABLE IF NOT EXISTS admin_audit_logs (id TEXT PRIMARY KEY NOT NULL, actor_id TEXT NOT NULL, actor_email TEXT, actor_role TEXT NOT NULL, action TEXT NOT NULL, resource_type TEXT NOT NULL, resource_id TEXT, previous_json TEXT, new_json TEXT, status TEXT NOT NULL DEFAULT 'published', created_at TEXT NOT NULL)`,
    `CREATE INDEX IF NOT EXISTS idx_audit_created_at ON admin_audit_logs(created_at DESC)`,
    `CREATE INDEX IF NOT EXISTS idx_audit_resource ON admin_audit_logs(resource_type, resource_id)`,
    `CREATE TABLE IF NOT EXISTS admin_activity_reviews (id TEXT PRIMARY KEY NOT NULL, user_id TEXT NOT NULL, signal_type TEXT NOT NULL, window_key TEXT NOT NULL, evidence_json TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending', first_seen_at TEXT NOT NULL, last_seen_at TEXT NOT NULL, reviewed_by TEXT, reviewed_at TEXT, created_at TEXT NOT NULL, UNIQUE(user_id, signal_type, window_key))`,
    `CREATE INDEX IF NOT EXISTS idx_activity_reviews_status ON admin_activity_reviews(status, last_seen_at DESC)`,
    `CREATE TABLE IF NOT EXISTS content_revisions (id TEXT PRIMARY KEY NOT NULL, resource_type TEXT NOT NULL, resource_id TEXT NOT NULL, version_num INTEGER NOT NULL, status TEXT NOT NULL CHECK (status IN ('draft','scheduled','published','archived')), snapshot_json TEXT NOT NULL, summary TEXT, author_id TEXT NOT NULL, author_email TEXT, created_at TEXT NOT NULL)`,
    `CREATE INDEX IF NOT EXISTS idx_revisions_lookup ON content_revisions(resource_type, resource_id, version_num DESC)`,
    `CREATE TABLE IF NOT EXISTS scheduled_publications (id TEXT PRIMARY KEY NOT NULL, resource_type TEXT NOT NULL, resource_id TEXT NOT NULL, payload_json TEXT NOT NULL, scheduled_for TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending', created_by TEXT NOT NULL, created_at TEXT NOT NULL, published_at TEXT)`,
    `CREATE INDEX IF NOT EXISTS idx_scheduled_due ON scheduled_publications(status, scheduled_for)`,
  ];
  for (const sql of ddl) {
    await db.prepare(sql).run();
  }

  const now = new Date().toISOString();
  for (const perm of PERMISSION_CATALOG) {
    await db
      .prepare("INSERT OR IGNORE INTO admin_permissions (permission_key, category, label, description) VALUES (?, ?, ?, ?)")
      .bind(perm.key, perm.category, perm.label, perm.desc)
      .run();
  }
  for (const role of DEFAULT_ROLES) {
    await db
      .prepare(
        "INSERT OR IGNORE INTO admin_roles (role_key, label, description, permissions_json, hierarchy_level, updated_at) VALUES (?, ?, ?, ?, ?, ?)"
      )
      .bind(role.roleKey, role.label, role.description, JSON.stringify(role.permissions), role.hierarchyLevel, now)
      .run();
  }
}

export async function loadRolePermissions(db, rawRole) {
  const normalized = rawRole === "admin" ? "super_admin" : rawRole || "student";
  if (normalized === "student") return { roleKey: "student", hierarchyLevel: 0, permissions: [] };
  const row = await db.prepare("SELECT * FROM admin_roles WHERE role_key = ?").bind(normalized).first();
  if (!row) {
    const def = DEFAULT_ROLES.find((r) => r.roleKey === normalized);
    return def ? { roleKey: def.roleKey, hierarchyLevel: def.hierarchyLevel, permissions: def.permissions } : { roleKey: normalized, hierarchyLevel: 0, permissions: [] };
  }
  let perms = [];
  try { perms = JSON.parse(row.permissions_json); } catch {}
  return { roleKey: row.role_key, hierarchyLevel: Number(row.hierarchy_level || 10), permissions: Array.isArray(perms) ? perms : [] };
}

export function profileHasPermission(actor, permission) {
  if (!actor || actor.isRestricted) return false;
  if (actor.roleKey === "super_admin" || (actor.permissions || []).includes("*")) return true;
  if (!permission) return (actor.permissions || []).length > 0;
  return (actor.permissions || []).includes(permission);
}

export async function resolveAdminActor(request, env, helpers) {
  const authHeader = request.headers.get("authorization") || "";
  const passcodePrefix = "Bearer tracelab-admin-passcode.";
  let passcode = request.headers.get("x-admin-passcode") || "";
  if (authHeader.startsWith(passcodePrefix)) {
    try { passcode = decodeURIComponent(authHeader.slice(passcodePrefix.length)); } catch { passcode = ""; }
  }
  const passcodeAttempts = globalThis.__tracelabAdminPasscodeAttempts || (globalThis.__tracelabAdminPasscodeAttempts = new Map());
  const passcodeKey = request.headers.get("cf-connecting-ip") || request.headers.get("x-forwarded-for") || "unknown";
  const attempt = passcodeAttempts.get(passcodeKey);
  const nowMs = Date.now();
  if (attempt && attempt.until > nowMs && attempt.count >= 5) {
    return { status: 429, error: "too_many_passcode_attempts", retryAfterMs: attempt.until - nowMs };
  }
  if (env?.ADMIN_PASSCODE && passcode && passcode === env.ADMIN_PASSCODE) {
    passcodeAttempts.delete(passcodeKey);
    return {
      userId: "passcode-super-admin",
      email: "admin@tracelab",
      fullName: "TraceLab Super Admin",
      role: "super_admin",
      roleKey: "super_admin",
      hierarchyLevel: 100,
      isAdmin: true,
      isSuperAdmin: true,
      isRestricted: false,
      permissions: ["*"],
    };
  }
  if (passcode) {
    const next = attempt && attempt.until > nowMs ? attempt : { count: 0, until: nowMs + 15 * 60 * 1000 };
    next.count += 1;
    passcodeAttempts.set(passcodeKey, next);
  }
  const user = await helpers.identity(request);
  if (!user) return { status: 401, error: "authentication_required" };
  const profile = await helpers.ensureUserProfile(env.DB, env, user);
  const email = (profile.email || "").toLowerCase();
  const verifiedEmail =
    !!(
      user?.email_confirmed_at ||
      user?.confirmed_at ||
      user?.email_confirmed ||
      user?.email_verified ||
      user?.identities?.some((identity) => identity?.identity_data?.email_verified)
    );
  const isOwner = verifiedEmail && helpers.ownerEmailSet(env).has(email);
  const rawRole = isOwner ? "super_admin" : (profile.role === "admin" ? "super_admin" : profile.role || "student");
  if (!verifiedEmail && rawRole !== "student") return { status: 403, error: "email_verification_required" };
  if (rawRole === "student") return { status: 403, error: "admin_role_required" };
  const row = await env.DB.prepare("SELECT is_restricted, restricted_reason, restricted_until FROM user_profiles WHERE user_id = ?").bind(profile.userId).first();
  const restrictionExpired = row?.restricted_until && row.restricted_until <= new Date().toISOString();
  if (restrictionExpired) {
    await env.DB.prepare("UPDATE user_profiles SET is_restricted = 0, restricted_reason = NULL, restricted_until = NULL WHERE user_id = ?")
      .bind(profile.userId)
      .run();
  }
  if (Number(row?.is_restricted || 0) === 1 && !restrictionExpired && !isOwner) {
    return { status: 403, error: "account_restricted", reason: row?.restricted_reason || "Account restricted by administrator" };
  }
  const roleMeta = await loadRolePermissions(env.DB, rawRole);
  return {
    ...profile,
    role: rawRole,
    roleKey: roleMeta.roleKey,
    hierarchyLevel: roleMeta.hierarchyLevel,
    permissions: roleMeta.permissions,
    isAdmin: true,
    isSuperAdmin: roleMeta.roleKey === "super_admin" || roleMeta.permissions.includes("*"),
    isRestricted: false,
  };
}

export async function recordAuditLog(db, actor, { action, resourceType, resourceId = null, previousValue = null, newValue = null, status = "published" }) {
  const id = "aud_" + crypto.randomUUID().slice(0, 14);
  const now = new Date().toISOString();
  const safeJson = (val) => {
    if (val === null || val === undefined) return null;
    try { return JSON.stringify(val).slice(0, 32000); } catch { return null; }
  };
  await db
    .prepare(
      "INSERT INTO admin_audit_logs (id, actor_id, actor_email, actor_role, action, resource_type, resource_id, previous_json, new_json, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
    )
    .bind(
      id,
      actor?.userId || "system",
      actor?.email || null,
      actor?.roleKey || actor?.role || "system",
      String(action || "update").slice(0, 80),
      String(resourceType || "platform").slice(0, 60),
      resourceId ? String(resourceId).slice(0, 120) : null,
      safeJson(previousValue),
      safeJson(newValue),
      String(status || "published").slice(0, 30),
      now
    )
    .run();
  return id;
}

export async function createRevision(db, actor, { resourceType, resourceId, status = "published", snapshot, summary = "" }) {
  const latest = await db
    .prepare("SELECT COALESCE(MAX(version_num), 0) AS mv FROM content_revisions WHERE resource_type = ? AND resource_id = ?")
    .bind(resourceType, String(resourceId))
    .first();
  const nextVer = Number(latest?.mv || 0) + 1;
  const id = "rev_" + crypto.randomUUID().slice(0, 14);
  const now = new Date().toISOString();
  await db
    .prepare(
      "INSERT INTO content_revisions (id, resource_type, resource_id, version_num, status, snapshot_json, summary, author_id, author_email, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
    )
    .bind(
      id,
      String(resourceType),
      String(resourceId),
      nextVer,
      ["draft", "scheduled", "published", "archived"].includes(status) ? status : "published",
      JSON.stringify(snapshot ?? {}).slice(0, 120000),
      String(summary || "").slice(0, 240),
      actor?.userId || "system",
      actor?.email || null,
      now
    )
    .run();
  return { id, versionNum: nextVer, createdAt: now };
}

export async function handleAdminPhase1(request, env, url, path, actor, helpers) {
  const { json, readBody, courses, topics, getPlatformSettings } = helpers;

  const deny = (perm) => {
    if (!profileHasPermission(actor, perm)) {
      return json({ error: "forbidden_permission", requiredPermission: perm, role: actor.roleKey }, 403, request);
    }
    return null;
  };

  if (request.method === "GET" && path === "/v1/admin/me") {
    return json({ actor, permissionCatalog: PERMISSION_CATALOG }, 200, request);
  }

  // ── 1. Command Centre (real D1 metrics + 14-day time-series) ───────
  if (request.method === "GET" && path === "/v1/admin/command-centre") {
    const blocked = deny("command:view");
    if (blocked) return blocked;

    const t0 = Date.now();
    const today = new Date().toISOString().slice(0, 10);
    const d1Ago = new Date(Date.now() - 86400000).toISOString();
    const d7Ago = new Date(Date.now() - 7 * 86400000).toISOString();
    const d30Ago = new Date(Date.now() - 30 * 86400000).toISOString();
    const d14Date = new Date(Date.now() - 13 * 86400000).toISOString().slice(0, 10);

    const [
      userTotals,
      dauRow,
      wauRow,
      mauRow,
      notesTotal,
      pendingNotes,
      quizTotal,
      attemptTotal,
      problemTotal,
      gemTotal,
      promptTotal,
      activeNotifs,
      stateRows,
      progressCountRow,
      auditRows,
      checkinSeries,
      attemptSeries,
      regSeries,
      settings,
    ] = await Promise.all([
      env.DB.prepare("SELECT COUNT(*) AS c, COALESCE(SUM(points), 0) AS xp FROM user_profiles").first(),
      env.DB.prepare("SELECT COUNT(*) AS c FROM user_profiles WHERE COALESCE(last_active_at, updated_at) >= ? OR last_checkin_date = ?").bind(d1Ago, today).first(),
      env.DB.prepare("SELECT COUNT(*) AS c FROM user_profiles WHERE COALESCE(last_active_at, updated_at) >= ?").bind(d7Ago).first(),
      env.DB.prepare("SELECT COUNT(*) AS c FROM user_profiles WHERE COALESCE(last_active_at, updated_at) >= ?").bind(d30Ago).first(),
      env.DB.prepare("SELECT COUNT(*) AS c FROM collaborative_notes").first(),
      env.DB.prepare("SELECT COUNT(*) AS c FROM collaborative_notes WHERE status = 'pending'").first(),
      env.DB.prepare("SELECT COUNT(*) AS c FROM quiz_questions").first(),
      env.DB.prepare("SELECT COUNT(*) AS c FROM quiz_attempts").first(),
      env.DB.prepare("SELECT COUNT(*) AS c FROM daily_problems").first(),
      env.DB.prepare("SELECT COUNT(*) AS c FROM daily_gems").first(),
      env.DB.prepare("SELECT COUNT(*) AS c FROM prompt_templates").first(),
      env.DB.prepare("SELECT COUNT(*) AS c FROM notifications WHERE is_active = 1").first(),
      env.DB.prepare("SELECT state_json FROM user_state LIMIT 500").all(),
      env.DB.prepare("SELECT COUNT(*) AS c FROM user_progress").first().catch(() => ({ c: 0 })),
      env.DB.prepare("SELECT id, actor_email, actor_role, action, resource_type, resource_id, status, created_at FROM admin_audit_logs ORDER BY created_at DESC LIMIT 20").all(),
      env.DB.prepare("SELECT checkin_date AS day, COUNT(*) AS cnt FROM daily_checkins WHERE checkin_date >= ? GROUP BY checkin_date").bind(d14Date).all(),
      env.DB.prepare("SELECT substr(created_at, 1, 10) AS day, COUNT(*) AS cnt FROM quiz_attempts WHERE created_at >= ? GROUP BY substr(created_at, 1, 10)").bind(d14Date).all(),
      env.DB.prepare("SELECT substr(created_at, 1, 10) AS day, COUNT(*) AS cnt FROM user_profiles WHERE created_at >= ? GROUP BY substr(created_at, 1, 10)").bind(d14Date).all(),
      getPlatformSettings(env.DB),
    ]);

    const dbLatencyMs = Date.now() - t0;

    // Real course completion aggregation from user_state JSON + user_progress
    const courseCompletion = Object.fromEntries(courses.map((c) => [c.subjectCode, { code: c.subjectCode, name: c.displayName, topicCount: c.topicCount, completedTopics: 0 }]));
    let totalTopicCompletions = Number(progressCountRow?.c || 0);
    for (const r of stateRows.results || []) {
      try {
        const parsed = JSON.parse(r.state_json);
        const prog = parsed?.progress || {};
        for (const [sc, list] of Object.entries(prog)) {
          if (Array.isArray(list)) {
            totalTopicCompletions += list.length;
            if (courseCompletion[sc]) courseCompletion[sc].completedTopics += list.length;
          }
        }
      } catch {}
    }

    // Build real 14-day series map (filling 0 only for dates with no DB rows)
    const chkMap = new Map((checkinSeries.results || []).map((r) => [r.day, Number(r.cnt || 0)]));
    const attMap = new Map((attemptSeries.results || []).map((r) => [r.day, Number(r.cnt || 0)]));
    const regMap = new Map((regSeries.results || []).map((r) => [r.day, Number(r.cnt || 0)]));
    const series14d = [];
    for (let i = 13; i >= 0; i--) {
      const day = new Date(Date.now() - i * 86400000).toISOString().slice(0, 10);
      series14d.push({
        date: day,
        checkins: chkMap.get(day) || 0,
        quizAttempts: attMap.get(day) || 0,
        registrations: regMap.get(day) || 0,
      });
    }

    // Read real DB courses/units/topics count if CMS tables exist
    let publishedCourses = courses.length;
    let totalUnits = courses.reduce((s, c) => s + (c.unitCount || (c.units || []).length), 0);
    let totalTopics = topics.length;
    try {
      const cRow = await env.DB.prepare("SELECT COUNT(*) AS c FROM courses WHERE status = 'published'").first();
      const uRow = await env.DB.prepare("SELECT COUNT(*) AS c FROM course_units").first();
      const tRow = await env.DB.prepare("SELECT COUNT(*) AS c FROM course_topics").first();
      if (Number(cRow?.c || 0) > 0) publishedCourses = Number(cRow.c);
      if (Number(uRow?.c || 0) > 0) totalUnits = Number(uRow.c);
      if (Number(tRow?.c || 0) > 0) totalTopics = Number(tRow.c);
    } catch {}

    return json({
      actor,
      kpis: {
        totalUsers: Number(userTotals?.c || 0),
        dau: Number(dauRow?.c || 0),
        wau: Number(wauRow?.c || 0),
        mau: Number(mauRow?.c || 0),
        totalStudentXp: Number(userTotals?.xp || 0),
        totalTopicCompletions,
        publishedCourses,
        totalUnits,
        totalTopics,
        totalNotes: Number(notesTotal?.c || 0),
        pendingModeration: Number(pendingNotes?.c || 0),
        totalQuizzes: Number(quizTotal?.c || 0),
        totalQuizAttempts: Number(attemptTotal?.c || 0),
        totalDailyProblems: Number(problemTotal?.c || 0),
        totalDailyGems: Number(gemTotal?.c || 0),
        totalPrompts: Number(promptTotal?.c || 0),
        activeNotifications: Number(activeNotifs?.c || 0),
      },
      courseCompletions: Object.values(courseCompletion),
      series14d,
      recentAudit: auditRows.results || [],
      health: {
        apiOk: true,
        dbOk: true,
        dbLatencyMs,
        r2Bound: !!env?.MEDIA_BUCKET,
        aiBound: !!(env?.AI || env?.GEMINI_API_KEY),
        maintenanceWeb: !!settings.websiteConfig?.maintenanceMode,
        maintenanceAndroid: !!settings.androidConfig?.maintenanceMode,
      },
      deployment: {
        branch: "migration/cloudflare-full-stack",
        service: "tracelab-cloudflare",
        stagingUrl: "https://tracelab.jyothiradithya6675.workers.dev",
      },
    }, 200, request);
  }

  // ── 2. Roles & Permissions ─────────────────────────────────────────
  if (path === "/v1/admin/roles") {
    const blocked = deny("users:roles");
    if (blocked) return blocked;
    if (request.method === "GET") {
      const roles = await env.DB.prepare("SELECT * FROM admin_roles ORDER BY hierarchy_level DESC").all();
      const perms = await env.DB.prepare("SELECT * FROM admin_permissions ORDER BY category, permission_key").all();
      return json({
        roles: (roles.results || []).map((r) => ({
          roleKey: r.role_key,
          label: r.label,
          description: r.description,
          permissions: (() => { try { return JSON.parse(r.permissions_json); } catch { return []; } })(),
          hierarchyLevel: Number(r.hierarchy_level || 10),
          updatedAt: r.updated_at,
        })),
        permissions: perms.results || [],
      }, 200, request);
    }
  }

  const roleMatch = path.match(/^\/v1\/admin\/roles\/([a-z_]+)$/);
  if (roleMatch && request.method === "PUT") {
    if (!actor.isSuperAdmin) {
      return json({ error: "super_admin_required_for_rbac_edits" }, 403, request);
    }
    const roleKey = roleMatch[1];
    if (!ROLE_KEY_SET.has(roleKey)) return json({ error: "unknown_role" }, 404, request);
    if (roleKey === "super_admin") return json({ error: "cannot_restrict_super_admin" }, 400, request);
    const body = await readBody(request);
    const perms = Array.isArray(body.permissions) ? body.permissions.filter((p) => VALID_PERM_SET.has(p) && p !== "*") : [];
    const existing = await env.DB.prepare("SELECT * FROM admin_roles WHERE role_key = ?").bind(roleKey).first();
    const now = new Date().toISOString();
    await env.DB.prepare("UPDATE admin_roles SET label = ?, description = ?, permissions_json = ?, updated_at = ? WHERE role_key = ?")
      .bind(
        String(body.label || existing?.label || roleKey).trim().slice(0, 60),
        String(body.description || existing?.description || "").trim().slice(0, 240),
        JSON.stringify([...new Set(perms)]),
        now,
        roleKey
      )
      .run();
    await recordAuditLog(env.DB, actor, {
      action: "role.permissions.update",
      resourceType: "admin_role",
      resourceId: roleKey,
      previousValue: existing ? JSON.parse(existing.permissions_json || "[]") : [],
      newValue: perms,
    });
    return json({ ok: true, roleKey, permissions: perms }, 200, request);
  }

  // ── 3. User & Access Management ────────────────────────────────────
  if (request.method === "GET" && path === "/v1/admin/users") {
    const blocked = deny("users:view");
    if (blocked) return blocked;
    const q = (url.searchParams.get("q") || "").trim().toLowerCase();
    const roleFilter = (url.searchParams.get("role") || "").trim().toLowerCase();
    const statusFilter = (url.searchParams.get("status") || "").trim().toLowerCase();
    const page = Math.max(1, Number(url.searchParams.get("page")) || 1);
    const limit = Math.min(50, Math.max(5, Number(url.searchParams.get("limit")) || 20));
    const offset = (page - 1) * limit;
    const now = new Date().toISOString();

    const where = [];
    const binds = [];
    if (q) {
      where.push("(LOWER(COALESCE(u.email,'')) LIKE ? OR LOWER(COALESCE(u.full_name,'')) LIKE ? OR LOWER(u.user_id) LIKE ?)");
      binds.push(`%${q}%`, `%${q}%`, `%${q}%`);
    }
    if (roleFilter && roleFilter !== "all") {
      if (roleFilter === "super_admin") where.push("u.role IN ('super_admin', 'admin')");
      else { where.push("u.role = ?"); binds.push(roleFilter); }
    }
    if (statusFilter === "restricted") {
      where.push("COALESCE(u.is_restricted, 0) = 1 AND (u.restricted_until IS NULL OR u.restricted_until > ?)");
      binds.push(now);
    } else if (statusFilter === "active") {
      where.push("(COALESCE(u.is_restricted, 0) = 0 OR (u.restricted_until IS NOT NULL AND u.restricted_until <= ?))");
      binds.push(now);
    }

    const whereSql = where.length ? "WHERE " + where.join(" AND ") : "";
    const countRow = await env.DB.prepare(`SELECT COUNT(*) AS c FROM user_profiles u ${whereSql}`).bind(...binds).first();
    const rows = await env.DB.prepare(
      `SELECT u.*, s.state_json, COALESCE(ar.review_count, 0) AS activity_review_count FROM user_profiles u LEFT JOIN user_state s ON s.user_id = u.user_id LEFT JOIN (SELECT user_id, COUNT(*) AS review_count FROM admin_activity_reviews WHERE status = 'pending' GROUP BY user_id) ar ON ar.user_id = u.user_id ${whereSql} ORDER BY COALESCE(u.last_active_at, u.updated_at) DESC LIMIT ? OFFSET ?`
    )
      .bind(...binds, limit, offset)
      .all();

    const users = (rows.results || []).map((r) => {
      let topicsCompleted = 0;
      try {
        const parsed = r.state_json ? JSON.parse(r.state_json) : null;
        if (parsed?.progress) {
          for (const arr of Object.values(parsed.progress)) {
            if (Array.isArray(arr)) topicsCompleted += arr.length;
          }
        }
      } catch {}
      return {
        userId: r.user_id,
        email: r.email || "",
        fullName: r.full_name || "Student",
        role: r.role === "admin" ? "super_admin" : r.role || "student",
        points: Number(r.points || 0),
        streakDays: Number(r.streak_days || 0),
        isRestricted: Number(r.is_restricted || 0) === 1 && (!r.restricted_until || r.restricted_until > now),
        restrictedReason: r.restricted_reason || "",
        restrictedUntil: r.restricted_until || null,
        activityReviewCount: Number(r.activity_review_count || 0),
        topicsCompleted,
        lastCheckinDate: r.last_checkin_date || null,
        createdAt: r.created_at,
        lastActiveAt: r.last_active_at || r.updated_at,
      };
    });

    return json({ users, total: Number(countRow?.c || 0), page, limit }, 200, request);
  }

  const userActMatch = path.match(/^\/v1\/admin\/users\/([A-Za-z0-9_-]+)\/activity$/);
  if (request.method === "GET" && userActMatch) {
    const blocked = deny("users:view");
    if (blocked) return blocked;
    const uid = userActMatch[1];
    const [prof, attempts, checkins, notes, submissions, audit] = await Promise.all([
      env.DB.prepare("SELECT * FROM user_profiles WHERE user_id = ?").bind(uid).first(),
      env.DB.prepare("SELECT id, subject_code, score, total, points_earned, created_at FROM quiz_attempts WHERE user_id = ? ORDER BY created_at DESC LIMIT 20").bind(uid).all(),
      env.DB.prepare("SELECT checkin_date, points_awarded, streak_day FROM daily_checkins WHERE user_id = ? ORDER BY checkin_date DESC LIMIT 14").bind(uid).all(),
      env.DB.prepare("SELECT id, subject_code, topic_name, title, status, created_at FROM collaborative_notes WHERE author_id = ? ORDER BY created_at DESC LIMIT 15").bind(uid).all(),
      env.DB.prepare("SELECT problem_id, language, status, points_awarded, submitted_at FROM daily_problem_submissions WHERE user_id = ? ORDER BY submitted_at DESC LIMIT 20").bind(uid).all(),
      env.DB.prepare("SELECT id, action, actor_email, previous_json, new_json, created_at FROM admin_audit_logs WHERE resource_type = 'user' AND resource_id = ? ORDER BY created_at DESC LIMIT 15").bind(uid).all(),
    ]);
    if (!prof) return json({ error: "user_not_found" }, 404, request);
    return json({
      user: prof,
      quizAttempts: attempts.results || [],
      checkins: checkins.results || [],
      notes: notes.results || [],
      problemSubmissions: submissions.results || [],
      adminHistory: audit.results || [],
    }, 200, request);
  }

  if (request.method === "GET" && path === "/v1/admin/activity-reviews") {
    const blocked = deny("users:view");
    if (blocked) return blocked;
    const quizCutoff = new Date(Date.now() - 10 * 60 * 1000).toISOString();
    const submissionCutoff = new Date(Date.now() - 15 * 60 * 1000).toISOString();
    const [quizBursts, failedSubmissions] = await Promise.all([
      env.DB.prepare(
        "SELECT a.user_id, u.email, u.full_name, COUNT(*) AS event_count, MIN(a.created_at) AS first_event_at, MAX(a.created_at) AS last_event_at FROM quiz_attempts a JOIN user_profiles u ON u.user_id = a.user_id WHERE a.created_at >= ? GROUP BY a.user_id HAVING COUNT(*) >= 5"
      ).bind(quizCutoff).all(),
      env.DB.prepare(
        "SELECT s.user_id, u.email, u.full_name, COUNT(*) AS event_count, MIN(s.submitted_at) AS first_event_at, MAX(s.submitted_at) AS last_event_at FROM daily_problem_submissions s JOIN user_profiles u ON u.user_id = s.user_id WHERE s.status = 'failed' AND s.submitted_at >= ? GROUP BY s.user_id HAVING COUNT(*) >= 5"
      ).bind(submissionCutoff).all(),
    ]);

    const now = new Date().toISOString();
    const windowKey = now.slice(0, 13);
    const candidates = [
      ...(quizBursts.results || []).map((row) => ({
        ...row,
        signalType: "rapid_quiz_attempts",
        description: "At least 5 quiz attempts recorded in a 10-minute window.",
      })),
      ...(failedSubmissions.results || []).map((row) => ({
        ...row,
        signalType: "repeated_failed_submissions",
        description: "At least 5 failed coding submissions recorded in a 15-minute window.",
      })),
    ];

    for (const candidate of candidates) {
      const evidence = {
        eventCount: Number(candidate.event_count),
        firstEventAt: candidate.first_event_at,
        lastEventAt: candidate.last_event_at,
        description: candidate.description,
      };
      const id = "review_" + crypto.randomUUID().slice(0, 14);
      await env.DB.prepare(
        "INSERT INTO admin_activity_reviews (id, user_id, signal_type, window_key, evidence_json, status, first_seen_at, last_seen_at, created_at) VALUES (?, ?, ?, ?, ?, 'pending', ?, ?, ?) ON CONFLICT(user_id, signal_type, window_key) DO UPDATE SET evidence_json = excluded.evidence_json, last_seen_at = excluded.last_seen_at"
      ).bind(id, candidate.user_id, candidate.signalType, windowKey, JSON.stringify(evidence), now, now, now).run();
    }

    const reviews = await env.DB.prepare(
      "SELECT r.id, r.user_id, r.signal_type, r.evidence_json, r.status, r.first_seen_at, r.last_seen_at, u.email, u.full_name, u.role, u.is_restricted, u.restricted_reason, u.restricted_until FROM admin_activity_reviews r JOIN user_profiles u ON u.user_id = r.user_id WHERE r.status = 'pending' ORDER BY r.last_seen_at DESC LIMIT 100"
    ).all();
    return json({
      reviews: (reviews.results || []).map((row) => {
        let evidence = {};
        try { evidence = JSON.parse(row.evidence_json || "{}"); } catch {}
        return {
          id: row.id,
          userId: row.user_id,
          email: row.email || "",
          fullName: row.full_name || "Student",
          role: row.role === "admin" ? "super_admin" : row.role || "student",
          signalType: row.signal_type,
          evidence,
          status: row.status,
          firstSeenAt: row.first_seen_at,
          lastSeenAt: row.last_seen_at,
          isRestricted: Number(row.is_restricted || 0) === 1 && (!row.restricted_until || row.restricted_until > now),
          restrictedReason: row.restricted_reason || "",
          restrictedUntil: row.restricted_until || null,
        };
      }),
    }, 200, request);
  }

  const activityReviewMatch = path.match(/^\/v1\/admin\/activity-reviews\/([A-Za-z0-9_-]+)$/);
  if (request.method === "PATCH" && activityReviewMatch) {
    const blocked = deny("users:restrict");
    if (blocked) return blocked;
    const body = await readBody(request);
    const status = String(body.status || "");
    if (!["reviewed", "dismissed"].includes(status)) return json({ error: "invalid_review_status" }, 400, request);
    const review = await env.DB.prepare("SELECT * FROM admin_activity_reviews WHERE id = ?").bind(activityReviewMatch[1]).first();
    if (!review) return json({ error: "activity_review_not_found" }, 404, request);
    const now = new Date().toISOString();
    await env.DB.prepare("UPDATE admin_activity_reviews SET status = ?, reviewed_by = ?, reviewed_at = ? WHERE id = ?")
      .bind(status, actor.userId, now, activityReviewMatch[1]).run();
    await recordAuditLog(env.DB, actor, {
      action: `activity_review.${status}`,
      resourceType: "user",
      resourceId: review.user_id,
      previousValue: { status: review.status, signalType: review.signal_type },
      newValue: { status, signalType: review.signal_type },
    });
    return json({ ok: true, id: activityReviewMatch[1], status }, 200, request);
  }

  const resetPasswordMatch = path.match(/^\/v1\/admin\/users\/([A-Za-z0-9_-]+)\/password-reset$/);
  if (request.method === "POST" && resetPasswordMatch) {
    const blocked = deny("users:restrict");
    if (blocked) return blocked;
    const targetId = resetPasswordMatch[1];
    const target = await env.DB.prepare("SELECT user_id, email, role FROM user_profiles WHERE user_id = ?").bind(targetId).first();
    if (!target) return json({ error: "user_not_found" }, 404, request);
    const targetRole = target.role === "admin" ? "super_admin" : target.role || "student";
    if (targetRole === "super_admin" && !actor.isSuperAdmin) return json({ error: "cannot_reset_super_admin_password" }, 403, request);
    if (!target.email) return json({ error: "user_email_unavailable" }, 400, request);
    if (typeof helpers.sendPasswordReset !== "function") return json({ error: "password_reset_unavailable" }, 503, request);
    try {
      await helpers.sendPasswordReset(target.email);
    } catch (error) {
      console.error("Admin password reset email failed", error);
      return json({ error: "password_reset_email_failed" }, 502, request);
    }
    await recordAuditLog(env.DB, actor, {
      action: "user.password_reset_email",
      resourceType: "user",
      resourceId: targetId,
      newValue: { email: target.email },
    });
    return json({ ok: true, userId: targetId }, 200, request);
  }

  const patchUser = path.match(/^\/v1\/admin\/users\/([A-Za-z0-9_-]+)$/);
  if (request.method === "PATCH" && patchUser) {
    const targetId = patchUser[1];
    const body = await readBody(request);
    const row = await env.DB.prepare("SELECT * FROM user_profiles WHERE user_id = ?").bind(targetId).first();
    if (!row) return json({ error: "user_not_found" }, 404, request);

    const currentRole = row.role === "admin" ? "super_admin" : row.role || "student";
    let nextRole = currentRole;
    if (body.role !== undefined) {
      const blocked = deny("users:roles");
      if (blocked) return blocked;
      const requestedRole = body.role === "admin" ? "super_admin" : String(body.role).trim();
      if (requestedRole !== "student" && !ROLE_KEY_SET.has(requestedRole)) {
        return json({ error: "invalid_role" }, 400, request);
      }
      // Strict privilege escalation lock: only Super Admin can touch super_admin role
      if ((requestedRole === "super_admin" || currentRole === "super_admin") && !actor.isSuperAdmin) {
        return json({ error: "only_super_admin_can_assign_or_modify_super_admin" }, 403, request);
      }
      // Prevent admin from self-demoting or escalating self
      if (targetId === actor.userId && requestedRole !== currentRole) {
        return json({ error: "cannot_change_own_role" }, 400, request);
      }
      nextRole = requestedRole;
    }

    let nextPoints = Number(row.points || 0);
    if (body.deltaPoints !== undefined && Number(body.deltaPoints) !== 0) {
      const blocked = deny("users:xp");
      if (blocked) return blocked;
      const delta = Number.isFinite(Number(body.deltaPoints)) ? Math.trunc(Number(body.deltaPoints)) : 0;
      nextPoints = Math.max(0, nextPoints + delta);
    }

    let nextRestricted = Number(row.is_restricted || 0);
    let nextReason = row.restricted_reason || null;
    let nextRestrictedUntil = row.restricted_until || null;
    if (body.isRestricted !== undefined) {
      const blocked = deny("users:restrict");
      if (blocked) return blocked;
      if (currentRole === "super_admin" && !actor.isSuperAdmin) {
        return json({ error: "cannot_restrict_super_admin" }, 403, request);
      }
      if (targetId === actor.userId) {
        return json({ error: "cannot_restrict_self" }, 400, request);
      }
      nextRestricted = body.isRestricted ? 1 : 0;
      nextReason = body.isRestricted ? String(body.restrictedReason || "Restricted by administrator").trim().slice(0, 240) : null;
      if (!body.isRestricted) {
        nextRestrictedUntil = null;
      } else if (body.restrictedUntil === null || body.restrictedUntil === undefined || body.restrictedUntil === "") {
        nextRestrictedUntil = null;
      } else {
        const restrictedUntil = new Date(body.restrictedUntil);
        if (!Number.isFinite(restrictedUntil.getTime()) || restrictedUntil.getTime() <= Date.now()) {
          return json({ error: "invalid_restriction_expiry" }, 400, request);
        }
        nextRestrictedUntil = restrictedUntil.toISOString();
      }
    }

    const now = new Date().toISOString();
    await env.DB.prepare(
      "UPDATE user_profiles SET role = ?, points = ?, is_restricted = ?, restricted_reason = ?, restricted_until = ?, updated_at = ? WHERE user_id = ?"
    )
      .bind(nextRole, nextPoints, nextRestricted, nextReason, nextRestrictedUntil, now, targetId)
      .run();

    await recordAuditLog(env.DB, actor, {
      action: "user.update",
      resourceType: "user",
      resourceId: targetId,
      previousValue: { role: currentRole, points: Number(row.points || 0), isRestricted: Number(row.is_restricted || 0) === 1, restrictedUntil: row.restricted_until || null },
      newValue: { role: nextRole, points: nextPoints, isRestricted: nextRestricted === 1, restrictedReason: nextReason, restrictedUntil: nextRestrictedUntil },
    });

    return json({ ok: true, userId: targetId, role: nextRole, points: nextPoints, isRestricted: nextRestricted === 1, restrictedUntil: nextRestrictedUntil }, 200, request);
  }

  // ── 4. Audit Logs & Revision History ───────────────────────────────
  if (request.method === "GET" && path === "/v1/admin/audit-logs") {
    const blocked = deny("audit:view");
    if (blocked) return blocked;
    const actionF = (url.searchParams.get("action") || "").trim().toLowerCase();
    const resF = (url.searchParams.get("resourceType") || "").trim().toLowerCase();
    const actorF = (url.searchParams.get("actor") || "").trim().toLowerCase();
    const page = Math.max(1, Number(url.searchParams.get("page")) || 1);
    const limit = Math.min(100, Math.max(10, Number(url.searchParams.get("limit")) || 30));
    const offset = (page - 1) * limit;

    const where = [];
    const binds = [];
    if (actionF) { where.push("LOWER(action) LIKE ?"); binds.push(`%${actionF}%`); }
    if (resF && resF !== "all") { where.push("LOWER(resource_type) = ?"); binds.push(resF); }
    if (actorF) { where.push("LOWER(COALESCE(actor_email, actor_id)) LIKE ?"); binds.push(`%${actorF}%`); }
    const whereSql = where.length ? "WHERE " + where.join(" AND ") : "";
    const countRow = await env.DB.prepare(`SELECT COUNT(*) AS c FROM admin_audit_logs ${whereSql}`).bind(...binds).first();
    const rows = await env.DB.prepare(`SELECT * FROM admin_audit_logs ${whereSql} ORDER BY created_at DESC LIMIT ? OFFSET ?`)
      .bind(...binds, limit, offset)
      .all();

    return json({ logs: rows.results || [], total: Number(countRow?.c || 0), page, limit }, 200, request);
  }

  if (request.method === "GET" && path === "/v1/admin/revisions") {
    const blocked = deny("audit:view");
    if (blocked) return blocked;
    const resType = (url.searchParams.get("resourceType") || "").trim();
    const resId = (url.searchParams.get("resourceId") || "").trim();
    const where = [];
    const binds = [];
    if (resType && resType !== "all") { where.push("resource_type = ?"); binds.push(resType); }
    if (resId) { where.push("resource_id = ?"); binds.push(resId); }
    const whereSql = where.length ? "WHERE " + where.join(" AND ") : "";
    const rows = await env.DB.prepare(`SELECT * FROM content_revisions ${whereSql} ORDER BY created_at DESC LIMIT 60`).bind(...binds).all();
    return json({ revisions: rows.results || [] }, 200, request);
  }

  const restoreMatch = path.match(/^\/v1\/admin\/revisions\/([A-Za-z0-9_-]+)\/restore$/);
  if (request.method === "POST" && restoreMatch) {
    const blocked = deny("revisions:restore");
    if (blocked) return blocked;
    const rev = await env.DB.prepare("SELECT * FROM content_revisions WHERE id = ?").bind(restoreMatch[1]).first();
    if (!rev) return json({ error: "revision_not_found" }, 404, request);
    let snap = null;
    try { snap = JSON.parse(rev.snapshot_json); } catch {}
    if (!snap) return json({ error: "corrupt_revision_snapshot" }, 400, request);

    const now = new Date().toISOString();
    if (rev.resource_type === "platform_setting") {
      await env.DB.prepare(
        "INSERT INTO platform_settings (key, value_json, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at"
      )
        .bind(rev.resource_id, JSON.stringify(snap), now)
        .run();
    } else if (rev.resource_type === "topic_content") {
      await env.DB.prepare(
        "UPDATE topic_content SET published_json = ?, draft_json = ?, draft_status = 'published', published_at = ?, updated_by = ?, updated_at = ? WHERE (subject_code || '::' || topic_key) = ? OR topic_id = ?"
      )
        .bind(JSON.stringify(snap), JSON.stringify(snap), now, actor.email || actor.userId, now, rev.resource_id, rev.resource_id)
        .run();
    } else if (rev.resource_type === "cms_page") {
      await env.DB.prepare(
        "UPDATE cms_pages SET published_json = ?, draft_json = ?, status = 'published', published_at = ?, updated_by = ?, updated_at = ? WHERE slug = ? OR id = ?"
      )
        .bind(JSON.stringify(snap), JSON.stringify(snap), now, actor.email || actor.userId, now, rev.resource_id, rev.resource_id)
        .run();
    } else {
      return json({ error: "unsupported_revision_restore_type" }, 400, request);
    }

    const created = await createRevision(env.DB, actor, {
      resourceType: rev.resource_type,
      resourceId: rev.resource_id,
      status: "published",
      snapshot: snap,
      summary: `Restored from version v${rev.version_num}`,
    });
    await recordAuditLog(env.DB, actor, {
      action: "revision.restore",
      resourceType: rev.resource_type,
      resourceId: rev.resource_id,
      previousValue: { restoredFromVersion: rev.version_num },
      newValue: { newVersion: created.versionNum },
    });
    return json({ ok: true, restoredVersion: rev.version_num, newRevision: created }, 200, request);
  }

  return null;
}
