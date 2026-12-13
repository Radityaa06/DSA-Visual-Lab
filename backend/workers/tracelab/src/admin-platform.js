import { profileHasPermission, createRevision, recordAuditLog } from "./admin-core.js";
import { ensurePhase2Schema } from "./admin-cms.js";
import { ensurePhase3Schema } from "./admin-pages.js";
import { ensurePhase4Schema } from "./admin-learning.js";

const ALLOWED_IMAGE_MIME = new Map([
  ["image/png", "png"],
  ["image/jpeg", "jpg"],
  ["image/webp", "webp"],
  ["image/gif", "gif"],
  ["image/svg+xml", "svg"],
]);

function safeParse(raw, fallback) {
  if (!raw || typeof raw !== "string") return fallback;
  try { return JSON.parse(raw); } catch { return fallback; }
}

function csvCell(val) {
  const s = String(val ?? "");
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function toCsv(headers, rows) {
  return [headers.map(csvCell).join(","), ...rows.map((r) => headers.map((h) => csvCell(r[h])).join(","))].join("\r\n");
}

function isSafeSvg(bytesOrText) {
  const text = typeof bytesOrText === "string"
    ? bytesOrText
    : new TextDecoder().decode(bytesOrText);
  if (!/<svg[\s>]/i.test(text)) return false;
  if (/<script\b|javascript:|on[a-z]+\s*=/i.test(text)) return false;
  return true;
}


export async function runDueScheduledPublications(db, limit = 50) {
  if (!db) return { processed: 0, failed: 0, skipped: 0 };
  await ensurePhase2Schema(db);
  await ensurePhase3Schema(db);
  await ensurePhase5Schema(db);
  const now = new Date().toISOString();
  const due = await db.prepare("SELECT * FROM scheduled_publications WHERE status='pending' AND scheduled_for<=? ORDER BY scheduled_for ASC LIMIT ?").bind(now, Math.max(1, Math.min(100, limit))).all();
  let processed = 0, failed = 0, skipped = 0;
  const systemActor = { userId: "system:scheduler", email: "scheduler@tracelab.internal", role: "system", isAdmin: true };
  for (const item of due.results || []) {
    const claim = await db.prepare("UPDATE scheduled_publications SET status='processing',last_attempt_at=?,attempts=COALESCE(attempts,0)+1 WHERE id=? AND status='pending'").bind(now, item.id).run();
    if (claim?.meta && Number(claim.meta.changes) === 0) { skipped++; continue; }
    try {
      const payload = safeParse(item.payload_json, null);
      if (!payload || typeof payload !== "object") throw new Error("Scheduled payload is invalid JSON.");
      if (item.resource_type === "topic_content") {
        const parts = String(item.resource_id || "").split("::");
        const subjectCode = String(parts.shift() || "").toUpperCase();
        const topicKey = parts.join("::");
        const doc = payload.document || payload.snapshot;
        if (!/^[A-Z0-9_-]{2,16}$/.test(subjectCode) || !topicKey || !doc || typeof doc !== "object") throw new Error("Topic publication requires subject::topic and document snapshot.");
        const existing = await db.prepare("SELECT id,topic_id FROM topic_content WHERE subject_code=? AND topic_key=?").bind(subjectCode, topicKey).first();
        const id = existing?.id || ("tc_" + subjectCode.toLowerCase() + "_" + topicKey.replace(/[^a-zA-Z0-9_-]/g, "_"));
        const stamp = new Date().toISOString();
        const serialized = JSON.stringify(doc);
        await db.prepare("INSERT INTO topic_content (id,topic_id,subject_code,topic_key,title,draft_json,published_json,draft_status,published_at,updated_by) VALUES (?,?,?,?,?,?,?,'published',?,?) ON CONFLICT(subject_code,topic_key) DO UPDATE SET title=excluded.title,draft_json=excluded.draft_json,published_json=excluded.published_json,draft_status='published',published_at=excluded.published_at,updated_at=excluded.published_at,updated_by=excluded.updated_by")
          .bind(id, existing?.topic_id || null, subjectCode, topicKey, String(doc.title || "").slice(0, 180), serialized, serialized, stamp, "system:scheduler").run();
        await createRevision(db, systemActor, { resourceType: "topic_content", resourceId: subjectCode + "::" + topicKey, status: "published", snapshot: doc, summary: "Scheduled publication" });
        await recordAuditLog(db, systemActor, { action: "scheduled.topic.publish", resourceType: "topic_content", resourceId: subjectCode + "::" + topicKey });
      } else if (item.resource_type === "cms_page") {
        const slug = String(item.resource_id || "");
        const snapshot = payload.snapshot || payload;
        const meta = snapshot.meta || {};
        const sections = Array.isArray(snapshot.sections) ? snapshot.sections : [];
        if (!/^[a-z0-9][a-z0-9-]{0,79}$/.test(slug) || !snapshot || typeof snapshot !== "object") throw new Error("Page publication requires valid slug and snapshot.");
        const page = await db.prepare("SELECT id FROM cms_pages WHERE slug=?").bind(slug).first();
        if (!page) throw new Error("CMS page does not exist.");
        const stamp = new Date().toISOString();
        await db.prepare("UPDATE cms_pages SET published_json=?,status='published',published_at=?,updated_at=?,updated_by='system:scheduler' WHERE slug=?").bind(JSON.stringify(meta), stamp, stamp, slug).run();
        for (const section of sections) {
          if (!section?.id) continue;
          await db.prepare("UPDATE cms_sections SET published_json=?,status='published',is_visible=?,updated_at=?,updated_by='system:scheduler' WHERE id=? AND page_slug=?")
            .bind(JSON.stringify(section.props || {}), section.isVisible === false ? 0 : 1, stamp, String(section.id), slug).run();
        }
        await createRevision(db, systemActor, { resourceType: "cms_page", resourceId: slug, status: "published", snapshot, summary: "Scheduled page publication" });
        await recordAuditLog(db, systemActor, { action: "scheduled.page.publish", resourceType: "cms_page", resourceId: slug });
      } else {
        throw new Error("Unsupported scheduled resource type.");
      }
      await db.prepare("UPDATE scheduled_publications SET status='executed',published_at=?,last_error=NULL WHERE id=? AND status='processing'").bind(new Date().toISOString(), item.id).run();
      processed++;
    } catch (error) {
      const attempt = Number(item.attempts || 0) + 1;
      const nextStatus = attempt >= 5 ? "failed" : "pending";
      await db.prepare("UPDATE scheduled_publications SET status=?,last_error=? WHERE id=? AND status='processing'")
        .bind(nextStatus, String(error?.message || "scheduled_publish_failed").slice(0, 500), item.id).run();
      failed++;
    }
  }
  return { processed, failed, skipped };
}

const p5SchemaDone = new WeakSet();

export async function ensurePhase5Schema(db) {
  if (!db || p5SchemaDone.has(db)) return;
  await db.prepare(
    `CREATE TABLE IF NOT EXISTS media_assets (
      id TEXT PRIMARY KEY,
      r2_key TEXT NOT NULL UNIQUE,
      filename TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      size_bytes INTEGER NOT NULL DEFAULT 0,
      folder TEXT NOT NULL DEFAULT 'general',
      alt_text TEXT NOT NULL DEFAULT '',
      public_url TEXT NOT NULL,
      storage_mode TEXT NOT NULL DEFAULT 'r2',
      inline_data TEXT,
      uploaded_by TEXT,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    )`
  ).run().catch(() => {});
  await db.prepare(`CREATE INDEX IF NOT EXISTS idx_media_folder ON media_assets(folder, created_at DESC)`).run().catch(() => {});

  const scheduleAlters = [
    "ALTER TABLE scheduled_publications ADD COLUMN attempts INTEGER NOT NULL DEFAULT 0",
    "ALTER TABLE scheduled_publications ADD COLUMN last_error TEXT",
    "ALTER TABLE scheduled_publications ADD COLUMN last_attempt_at TEXT"
  ];
  for (const sql of scheduleAlters) await db.prepare(sql).run().catch(() => {});
  const notifAlters = [
    `ALTER TABLE notifications ADD COLUMN priority TEXT DEFAULT 'normal'`,
    `ALTER TABLE notifications ADD COLUMN scheduled_for TEXT`,
    `ALTER TABLE notifications ADD COLUMN expires_at TEXT`,
    `ALTER TABLE notifications ADD COLUMN target_group TEXT DEFAULT 'all'`
  ];
  for (const sql of notifAlters) {
    await db.prepare(sql).run().catch(() => {});
  }
  p5SchemaDone.add(db);
}

export async function handlePublicPhase5(request, env, path, { json }) {
  const db = env?.DB;
  if (!db) return null;

  // Safe public asset serving (/api/v1/media/:id)
  const mediaServe = path.match(/^\/v1\/media\/([A-Za-z0-9_.-]+)$/);
  if (mediaServe && request.method === "GET") {
    await ensurePhase5Schema(db);
    const id = mediaServe[1];
    const row = await db.prepare(`SELECT * FROM media_assets WHERE id = ?`).bind(id).first().catch(() => null);
    if (!row) return json({ error: "media_not_found" }, 404, request);

    const secHeaders = {
      "content-type": row.mime_type || "application/octet-stream",
      "x-content-type-options": "nosniff",
      "cache-control": "public, max-age=3600",
      ...(row.mime_type === "image/svg+xml" ? { "content-security-policy": "sandbox" } : {})
    };

    if (row.storage_mode === "r2" && env?.MEDIA_BUCKET) {
      const obj = await env.MEDIA_BUCKET.get(row.r2_key);
      if (!obj) return json({ error: "media_object_missing" }, 404, request);
      return new Response(obj.body, { status: 200, headers: secHeaders });
    }

    if (row.inline_data) {
      const bin = Uint8Array.from(atob(row.inline_data), (c) => c.charCodeAt(0));
      return new Response(bin, { status: 200, headers: secHeaders });
    }
    return json({ error: "media_unavailable" }, 404, request);
  }

  return null;
}

export async function handleAdminPhase5(request, env, url, path, actor, helpers) {
  const { json, readBody, getPlatformSettings, defaultAndroidConfig } = helpers;
  const db = env?.DB;
  if (!db) return json({ error: "D1 database binding missing" }, 503, request);
  await ensurePhase5Schema(db);

  const deny = (perm) => {
    if (!actor?.isAdmin) return json({ error: "Admin authentication required" }, actor?.isSignedIn ? 403 : 401, request);
    if (perm && !profileHasPermission(actor, perm)) {
      return json({ error: "forbidden_permission", requiredPermission: perm, role: actor.roleKey }, 403, request);
    }
    return null;
  };

  // ==================================================================
  // 1. Enhanced Notifications Centre
  // ==================================================================
  if (path === "/v1/admin/notifications" && request.method === "GET") {
    const blocked = deny("command:view");
    if (blocked) return blocked;
    const rows = (await db.prepare(
      `SELECT n.*, (SELECT COUNT(*) FROM notification_reads r WHERE r.notification_id = n.id) AS read_count
       FROM notifications n ORDER BY n.created_at DESC LIMIT 80`
    ).all().catch(() => ({ results: [] }))).results || [];
    return json({ notifications: rows }, 200, request);
  }

  if (path === "/v1/admin/notifications/broadcast" && request.method === "POST") {
    const blocked = deny("notifications:send");
    if (blocked) return blocked;
    const body = await readBody(request);
    const title = String(body.title || "").trim().slice(0, 120);
    const bodyText = String(body.body || "").trim().slice(0, 800);
    if (!title || !bodyText) return json({ error: "title_and_body_required" }, 400, request);
    const kind = ["announcement", "exam", "reward", "update"].includes(body.kind) ? body.kind : "announcement";
    const targetPlatform = ["all", "website", "android"].includes(body.targetPlatform) ? body.targetPlatform : "all";
    const priority = ["low", "normal", "high", "urgent"].includes(body.priority) ? body.priority : "normal";
    const targetGroup = String(body.targetGroup || "all").slice(0, 40);
    const targetUserId = body.targetUserId ? String(body.targetUserId).trim() : null;
    const link = body.link ? String(body.link).trim().slice(0, 240) : null;
    const scheduledFor = body.scheduledFor ? String(body.scheduledFor) : null;
    const expiresAt = body.expiresAt ? String(body.expiresAt) : null;
    const id = "notif_" + crypto.randomUUID().slice(0, 12);
    const now = new Date().toISOString();

    await db.prepare(
      `INSERT INTO notifications (id, title, body, kind, link, target_user_id, target_platform, priority, scheduled_for, expires_at, target_group, created_by, is_active, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`
    ).bind(id, title, bodyText, kind, link, targetUserId, targetPlatform, priority, scheduledFor, expiresAt, targetGroup, actor.email || actor.userId, now).run();

    await recordAuditLog(db, actor, { action: "notification.broadcast", resourceType: "notification", resourceId: id, newValue: { title, kind, targetPlatform, priority, targetGroup } });
    return json({ ok: true, id }, 201, request);
  }

  const notifPatch = path.match(/^\/v1\/admin\/notifications\/([A-Za-z0-9_-]+)$/);
  if (notifPatch && request.method === "PATCH") {
    const blocked = deny("notifications:send");
    if (blocked) return blocked;
    const id = notifPatch[1];
    const ex = await db.prepare(`SELECT * FROM notifications WHERE id = ?`).bind(id).first().catch(() => null);
    if (!ex) return json({ error: "notification_not_found" }, 404, request);
    const body = await readBody(request);
    const isActive = body.isActive === undefined ? ex.is_active : (body.isActive ? 1 : 0);
    await db.prepare(`UPDATE notifications SET is_active = ? WHERE id = ?`).bind(isActive, id).run();
    await recordAuditLog(db, actor, { action: "notification.toggle", resourceType: "notification", resourceId: id, newValue: { isActive } });
    return json({ ok: true }, 200, request);
  }

  // ==================================================================
  // 2. Android App Manager (Explicit Remote Config Boundary)
  // ==================================================================
  if (path === "/v1/admin/android") {
    if (request.method === "GET") {
      const blocked = deny("command:view");
      if (blocked) return blocked;
      const s = await getPlatformSettings(db);
      return json({
        config: s.androidConfig || defaultAndroidConfig,
        boundaryNotice: "Remote configuration controls live welcome banners, update notices, APK links, force-update checks, maintenance locks, and visibility flags. Changes to bundled Kotlin/Java/native WebView binaries require building and distributing a new signed APK."
      }, 200, request);
    }
    if (request.method === "PUT") {
      const blocked = deny("android:edit");
      if (blocked) return blocked;
      const body = await readBody(request);
      const s = await getPlatformSettings(db);
      const next = {
        ...(defaultAndroidConfig || {}),
        ...(s.androidConfig || {}),
        ...(body.config || {})
      };
      const now = new Date().toISOString();
      await db.prepare(
        `INSERT INTO platform_settings (key, value_json, updated_at) VALUES ('androidConfig', ?, ?)
         ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at`
      ).bind(JSON.stringify(next), now).run();
      await createRevision(db, actor, { resourceType: "platform_setting", resourceId: "androidConfig", status: "published", snapshot: next, summary: `Android remote config v${next.latestVersionName || "?"}` });
      await recordAuditLog(db, actor, { action: "android_config.update", resourceType: "platform_setting", resourceId: "androidConfig", newValue: { versionCode: next.latestVersionCode, forceUpdate: next.forceUpdate, maintenanceMode: next.maintenanceMode } });
      return json({ ok: true, config: next }, 200, request);
    }
  }

  // ==================================================================
  // 3. Media Library (R2 Primary + Safe Validated D1 Image Fallback)
  // ==================================================================
  if (path === "/v1/admin/media") {
    if (request.method === "GET") {
      const blocked = deny("command:view");
      if (blocked) return blocked;
      const folder = (url.searchParams.get("folder") || "all").trim();
      const search = (url.searchParams.get("search") || "").trim().toLowerCase();
      let rows = (await db.prepare(`SELECT id, r2_key, filename, mime_type, size_bytes, folder, alt_text, public_url, storage_mode, uploaded_by, created_at, updated_at FROM media_assets ORDER BY created_at DESC LIMIT 120`).all().catch(() => ({ results: [] }))).results || [];
      if (folder !== "all") rows = rows.filter((r) => r.folder === folder);
      if (search) rows = rows.filter((r) => (r.filename + " " + r.alt_text + " " + r.folder).toLowerCase().includes(search));
      return json({ assets: rows, r2Bound: !!env?.MEDIA_BUCKET }, 200, request);
    }

    if (request.method === "POST") {
      const blocked = deny("media:edit");
      if (blocked) return blocked;
      const body = await readBody(request);
      const filename = String(body.filename || "asset.png").replace(/[^A-Za-z0-9._-]/g, "_").slice(0, 120);
      const mimeType = String(body.mimeType || "").toLowerCase();
      const folder = String(body.folder || "general").replace(/[^a-z0-9_-]/gi, "-").toLowerCase().slice(0, 32) || "general";
      const altText = String(body.altText || "").slice(0, 240);
      const b64 = String(body.base64Data || "").replace(/^data:[^;]+;base64,/, "");

      if (!ALLOWED_IMAGE_MIME.has(mimeType)) {
        return json({ error: "unsupported_mime_type_only_safe_images_allowed" }, 400, request);
      }
      if (!b64) return json({ error: "file_data_required" }, 400, request);
      const approxBytes = Math.floor((b64.length * 3) / 4);
      const maxAllowed = env?.MEDIA_BUCKET ? 4 * 1024 * 1024 : 350 * 1024;
      if (approxBytes > maxAllowed) {
        return json({ error: `file_too_large_max_${env?.MEDIA_BUCKET ? "4MB" : "350KB"}` }, 400, request);
      }
      const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
      if (mimeType === "image/svg+xml" && !isSafeSvg(bytes)) {
        return json({ error: "unsafe_svg_script_content_rejected" }, 400, request);
      }

      const id = `med_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}.${ALLOWED_IMAGE_MIME.get(mimeType)}`;
      const r2Key = `${folder}/${id}`;
      const publicUrl = `/api/v1/media/${id}`;
      let storageMode = "inline-d1";
      let inlineData = null;

      if (env?.MEDIA_BUCKET) {
        await env.MEDIA_BUCKET.put(r2Key, bytes, { httpMetadata: { contentType: mimeType } });
        storageMode = "r2";
      } else {
        inlineData = b64;
      }

      await db.prepare(
        `INSERT INTO media_assets (id, r2_key, filename, mime_type, size_bytes, folder, alt_text, public_url, storage_mode, inline_data, uploaded_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).bind(id, r2Key, filename, mimeType, bytes.length, folder, altText, publicUrl, storageMode, inlineData, actor.email || actor.userId).run();

      await recordAuditLog(db, actor, { action: "media.upload", resourceType: "media_asset", resourceId: id, newValue: { filename, mimeType, bytes: bytes.length, storageMode } });
      return json({ ok: true, asset: { id, filename, mime_type: mimeType, size_bytes: bytes.length, folder, alt_text: altText, public_url: publicUrl, storage_mode: storageMode } }, 201, request);
    }
  }

  const mediaItemMatch = path.match(/^\/v1\/admin\/media\/([A-Za-z0-9_.-]+)$/);
  if (mediaItemMatch) {
    const blocked = deny("media:edit");
    if (blocked) return blocked;
    const id = mediaItemMatch[1];
    const ex = await db.prepare(`SELECT * FROM media_assets WHERE id = ?`).bind(id).first().catch(() => null);
    if (!ex) return json({ error: "media_not_found" }, 404, request);

    if (request.method === "PATCH") {
      const body = await readBody(request);
      const folder = body.folder !== undefined ? String(body.folder).replace(/[^a-z0-9_-]/gi, "-") : ex.folder;
      const altText = body.altText !== undefined ? String(body.altText).slice(0, 240) : ex.alt_text;
      await db.prepare(`UPDATE media_assets SET folder = ?, alt_text = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id = ?`).bind(folder, altText, id).run();
      await recordAuditLog(db, actor, { action: "media.update_meta", resourceType: "media_asset", resourceId: id, newValue: { folder, altText } });
      return json({ ok: true }, 200, request);
    }

    if (request.method === "DELETE") {
      if (ex.storage_mode === "r2" && env?.MEDIA_BUCKET) {
        await env.MEDIA_BUCKET.delete(ex.r2_key).catch(() => {});
      }
      await db.prepare(`DELETE FROM media_assets WHERE id = ?`).bind(id).run();
      await recordAuditLog(db, actor, { action: "media.delete", resourceType: "media_asset", resourceId: id, previousValue: { filename: ex.filename, folder: ex.folder } });
      return json({ ok: true }, 200, request);
    }
  }

  // ==================================================================
  // 4. Analytics & Real CSV Reports
  // ==================================================================
  if (path === "/v1/admin/analytics" && request.method === "GET") {
    const blocked = deny("analytics:view");
    if (blocked) return blocked;
    const days = Math.min(90, Math.max(7, Number(url.searchParams.get("days") || 30)));
    const cutoffIso = new Date(Date.now() - days * 86400000).toISOString();

    const [regByDay, attBySubject, dpSubs, xpBuckets, stateRows, aiErrs, notifPerf] = await Promise.all([
      db.prepare(`SELECT substr(created_at, 1, 10) AS day, COUNT(*) AS count FROM user_profiles WHERE created_at >= ? GROUP BY day ORDER BY day ASC`).bind(cutoffIso).all().catch(() => ({ results: [] })),
      db.prepare(`SELECT subject_code, COUNT(*) AS attempts, ROUND(AVG(score * 100.0 / NULLIF(total,0)), 1) AS avg_pct FROM quiz_attempts WHERE created_at >= ? GROUP BY subject_code`).bind(cutoffIso).all().catch(() => ({ results: [] })),
      db.prepare(`SELECT COUNT(*) AS count, COUNT(DISTINCT user_id) AS unique_users FROM daily_problem_submissions WHERE submitted_at >= ?`).bind(cutoffIso).first().catch(() => ({ count: 0, unique_users: 0 })),
      db.prepare(`SELECT CASE WHEN points = 0 THEN '0 XP' WHEN points < 100 THEN '1-99 XP' WHEN points < 500 THEN '100-499 XP' ELSE '500+ XP' END AS bucket, COUNT(*) AS users FROM user_profiles GROUP BY bucket`).all().catch(() => ({ results: [] })),
      db.prepare(`SELECT state_json FROM user_state`).all().catch(() => ({ results: [] })),
      db.prepare(`SELECT created_at, action_type, language, error_message FROM ai_usage_logs WHERE status != 'ok' ORDER BY created_at DESC LIMIT 20`).all().catch(() => ({ results: [] })),
      db.prepare(`SELECT n.id, n.title, n.target_platform, (SELECT COUNT(*) FROM notification_reads r WHERE r.notification_id = n.id) AS reads FROM notifications n ORDER BY n.created_at DESC LIMIT 10`).all().catch(() => ({ results: [] })),
    ]);

    const courseEngagement = {};
    for (const r of stateRows.results || []) {
      const st = safeParse(r.state_json, {});
      for (const [code, arr] of Object.entries(st.progress || {})) {
        if (!Array.isArray(arr)) continue;
        courseEngagement[code] = (courseEngagement[code] || 0) + arr.length;
      }
    }

    return json({
      days,
      registrationsSeries: regByDay.results || [],
      assessmentStats: attBySubject.results || [],
      dailyProblemStats: dpSubs || { count: 0, unique_users: 0 },
      xpDistribution: xpBuckets.results || [],
      courseEngagement: Object.entries(courseEngagement).map(([subjectCode, completions]) => ({ subjectCode, completions })),
      notificationPerformance: notifPerf.results || [],
      recentErrors: aiErrs.results || [],
    }, 200, request);
  }

  if (path === "/v1/admin/analytics/export.csv" && request.method === "GET") {
    const blocked = deny("analytics:view");
    if (blocked) return blocked;
    const type = url.searchParams.get("type") || "users";
    let csv = "";
    if (type === "attempts") {
      const rows = (await db.prepare(`SELECT id, user_id, subject_code, score, total, points_earned, created_at FROM quiz_attempts ORDER BY created_at DESC LIMIT 2000`).all().catch(() => ({ results: [] }))).results || [];
      csv = toCsv(["id", "user_id", "subject_code", "score", "total", "points_earned", "created_at"], rows);
    } else if (type === "audit") {
      const rows = (await db.prepare(`SELECT id, actor_email, actor_role, action, resource_type, resource_id, status, created_at FROM admin_audit_logs ORDER BY created_at DESC LIMIT 2000`).all().catch(() => ({ results: [] }))).results || [];
      csv = toCsv(["id", "actor_email", "actor_role", "action", "resource_type", "resource_id", "status", "created_at"], rows);
    } else {
      const rows = (await db.prepare(`SELECT user_id, email, full_name, role, points, streak_days, is_restricted, created_at, last_active_at FROM user_profiles ORDER BY created_at DESC LIMIT 5000`).all().catch(() => ({ results: [] }))).results || [];
      csv = toCsv(["user_id", "email", "full_name", "role", "points", "streak_days", "is_restricted", "created_at", "last_active_at"], rows);
    }
    return new Response(csv, {
      status: 200,
      headers: {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": `attachment; filename="tracelab-${type}-report.csv"`
      }
    });
  }

  // ==================================================================
  // 5. Database & Platform Settings (Health, Backups, Import, Scheduled)
  // ==================================================================
  if (path === "/v1/admin/database/health" && request.method === "GET") {
    const blocked = deny("db:health");
    if (blocked) return blocked;
    const t0 = Date.now();
    const tablesRes = (await db.prepare(`SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%' ORDER BY name ASC`).all().catch(() => ({ results: [] }))).results || [];
    const counts = {};
    for (const t of tablesRes) {
      const row = await db.prepare(`SELECT COUNT(*) AS c FROM "${t.name.replace(/"/g, "")}"`).first().catch(() => ({ c: 0 }));
      counts[t.name] = Number(row?.c || 0);
    }
    const latencyMs = Date.now() - t0;
    const schedPending = (await db.prepare(`SELECT * FROM scheduled_publications WHERE status IN ('pending','failed','processing') ORDER BY scheduled_for ASC LIMIT 30`).all().catch(() => ({ results: [] }))).results || [];
    const s = await getPlatformSettings(db);

    return json({
      dbOk: true,
      latencyMs,
      tables: counts,
      r2Bound: !!env?.MEDIA_BUCKET,
      aiBound: !!(env?.AI || env?.GEMINI_API_KEY),
      maintenance: {
        web: !!s.websiteConfig?.maintenanceMode,
        android: !!s.androidConfig?.maintenanceMode
      },
      scheduledPublications: schedPending
    }, 200, request);
  }

  if (path === "/v1/admin/database/export" && request.method === "GET") {
    const blocked = deny("db:health");
    if (blocked) return blocked;
    await Promise.all([ensurePhase2Schema(db), ensurePhase3Schema(db), ensurePhase4Schema(db)]);
    const [courses, units, topics, topicContent, cmsPages, cmsSections, quizzes, examSets, interviewQs, prompts, settings] = await Promise.all([
      db.prepare(`SELECT * FROM courses`).all().catch(() => ({ results: [] })),
      db.prepare(`SELECT * FROM course_units`).all().catch(() => ({ results: [] })),
      db.prepare(`SELECT * FROM course_topics`).all().catch(() => ({ results: [] })),
      db.prepare(`SELECT * FROM topic_content`).all().catch(() => ({ results: [] })),
      db.prepare(`SELECT * FROM cms_pages`).all().catch(() => ({ results: [] })),
      db.prepare(`SELECT * FROM cms_sections`).all().catch(() => ({ results: [] })),
      db.prepare(`SELECT * FROM quiz_questions`).all().catch(() => ({ results: [] })),
      db.prepare(`SELECT * FROM exam_sets`).all().catch(() => ({ results: [] })),
      db.prepare(`SELECT * FROM interview_questions`).all().catch(() => ({ results: [] })),
      db.prepare(`SELECT * FROM prompt_templates`).all().catch(() => ({ results: [] })),
      db.prepare(`SELECT key, value_json, updated_at FROM platform_settings`).all().catch(() => ({ results: [] })),
    ]);

    await recordAuditLog(db, actor, { action: "database.backup_export", resourceType: "database", resourceId: "cms_snapshot" });
    return json({
      exportedAt: new Date().toISOString(),
      schemaVersion: "008",
      data: {
        courses: courses.results || [],
        course_units: units.results || [],
        course_topics: topics.results || [],
        topic_content: topicContent.results || [],
        cms_pages: cmsPages.results || [],
        cms_sections: cmsSections.results || [],
        quiz_questions: quizzes.results || [],
        exam_sets: examSets.results || [],
        interview_questions: interviewQs.results || [],
        prompt_templates: prompts.results || [],
        platform_settings: settings.results || []
      }
    }, 200, request);
  }

  if (path === "/v1/admin/database/import" && request.method === "POST") {
    const blocked = deny("db:health");
    if (blocked) return blocked;
    const body = await readBody(request);
    const d = body.data;
    if (!d || typeof d !== "object") return json({ error: "backup_data_object_required" }, 400, request);

    let restoredCounts = {};
    if (Array.isArray(d.platform_settings)) {
      for (const s of d.platform_settings) {
        if (!s.key || typeof s.value_json !== "string") continue;
        await db.prepare(`INSERT INTO platform_settings (key, value_json, updated_at) VALUES (?, ?, strftime('%Y-%m-%dT%H:%M:%fZ','now')) ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json`).bind(s.key, s.value_json).run();
      }
      restoredCounts.platform_settings = d.platform_settings.length;
    }
    if (Array.isArray(d.cms_pages)) {
      for (const p of d.cms_pages) {
        if (!p.id || !p.slug) continue;
        await db.prepare(`INSERT INTO cms_pages (id, slug, title, description, draft_json, published_json, status, published_at, updated_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET draft_json = excluded.draft_json, published_json = excluded.published_json, status = excluded.status`).bind(p.id, p.slug, p.title || p.slug, p.description || "", p.draft_json || "{}", p.published_json || null, p.status || "published", p.published_at || null, actor.email || actor.userId).run();
      }
      restoredCounts.cms_pages = d.cms_pages.length;
    }
    if (Array.isArray(d.topic_content)) {
      for (const tc of d.topic_content) {
        if (!tc.subject_code || !tc.topic_key) continue;
        await db.prepare(`INSERT INTO topic_content (id, topic_id, subject_code, topic_key, title, draft_json, published_json, draft_status, published_at, updated_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(subject_code, topic_key) DO UPDATE SET draft_json = excluded.draft_json, published_json = excluded.published_json, draft_status = excluded.draft_status`).bind(tc.id || `tc_${tc.subject_code}_${tc.topic_key}`, tc.topic_id || null, tc.subject_code, tc.topic_key, tc.title || "", tc.draft_json || null, tc.published_json || null, tc.draft_status || "draft", tc.published_at || null, actor.email || actor.userId).run();
      }
      restoredCounts.topic_content = d.topic_content.length;
    }

    await recordAuditLog(db, actor, { action: "database.backup_import", resourceType: "database", resourceId: "cms_snapshot", newValue: restoredCounts });
    return json({ ok: true, restoredCounts }, 200, request);
  }

  if (path === "/v1/admin/scheduled" && request.method === "GET") {
    const blocked = deny("db:health");
    if (blocked) return blocked;
    const queue = await db.prepare("SELECT id,resource_type,resource_id,scheduled_for,status,attempts,last_error,created_at,published_at FROM scheduled_publications ORDER BY scheduled_for DESC LIMIT 100").all();
    return json({ items: queue.results || [] }, 200, request);
  }

  if (path === "/v1/admin/scheduled" && request.method === "POST") {
    const body = await readBody(request);
    const resourceType = String(body.resourceType || "");
    const resourceId = String(body.resourceId || "").trim().slice(0, 180);
    const requestedTime = Date.parse(body.scheduledFor || "");
    if (!Number.isFinite(requestedTime)) return json({ error: "invalid_scheduled_time" }, 400, request);
    const scheduledFor = new Date(requestedTime).toISOString();
    const payload = body.payload;
    const permission = resourceType === "topic_content" ? "notes:edit" : resourceType === "cms_page" ? "pages:edit" : "";
    if (!permission) return json({ error: "unsupported_scheduled_resource" }, 400, request);
    const blocked = deny(permission);
    if (blocked) return blocked;
    if (!resourceId || !payload || typeof payload !== "object" || Array.isArray(payload)) return json({ error: "invalid_scheduled_payload" }, 400, request);
    if (requestedTime <= Date.now() || requestedTime > Date.now() + 366 * 86400000) return json({ error: "scheduled_time_out_of_range" }, 400, request);
    if (JSON.stringify(payload).length > 120000) return json({ error: "scheduled_payload_too_large" }, 413, request);
    if (resourceType === "topic_content" && (!/^[A-Z0-9_-]{2,16}::.+/.test(resourceId) || !(payload.document || payload.snapshot))) return json({ error: "invalid_topic_publication" }, 400, request);
    if (resourceType === "cms_page" && (!/^[a-z0-9][a-z0-9-]{0,79}$/.test(resourceId) || !(payload.snapshot || payload).meta)) return json({ error: "invalid_page_publication" }, 400, request);
    const id = "sch_" + crypto.randomUUID().slice(0, 16);
    await db.prepare("INSERT INTO scheduled_publications (id,resource_type,resource_id,payload_json,scheduled_for,status,created_by,created_at,attempts) VALUES (?,?,?,?,?,'pending',?,?,0)")
      .bind(id, resourceType, resourceId, JSON.stringify(payload), scheduledFor, actor.email || actor.userId, new Date().toISOString()).run();
    await recordAuditLog(db, actor, { action: "scheduled.create", resourceType: "scheduled_publication", resourceId: id, status: "scheduled", newValue: { resourceType, resourceId, scheduledFor } });
    return json({ ok: true, id, scheduledFor }, 201, request);
  }

  if (path === "/v1/admin/scheduled/run" && request.method === "POST") {
    const blocked = deny("db:health");
    if (blocked) return blocked;
    const result = await runDueScheduledPublications(db);
    await recordAuditLog(db, actor, { action: "scheduled.process", resourceType: "scheduled_publication", resourceId: "queue", newValue: result });
    return json({ ok: true, ...result }, 200, request);
  }

  return null;
}
