import { profileHasPermission, recordAuditLog } from "./admin-core.js";
import { ensurePhase2Schema } from "./admin-cms.js";
import { ensurePhase3Schema } from "./admin-pages.js";

const EVENT_TYPES = new Set(["topic_opened", "topic_completed", "study_session", "quiz_completed", "code_run", "revision_reviewed"]);
const CODE_RE = /^[A-Z0-9_-]{2,16}$/;
const KEY_RE = /^[A-Za-z0-9_.:-]{1,120}$/;
const PHASE6_DONE = new WeakSet();

const safeParse = (raw, fallback = null) => {
  if (typeof raw !== "string" || !raw) return fallback;
  try { return JSON.parse(raw); } catch { return fallback; }
};
const textValue = (value, max) => String(value ?? "").trim().slice(0, max);

export function calculateNextReview(card, quality, now = new Date()) {
  const q = Math.max(0, Math.min(5, Math.round(Number(quality))));
  const easeFactor = Math.max(1.3, Math.min(3, Number(card?.ease_factor || card?.easeFactor) || 2.5));
  let ease = easeFactor + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02));
  ease = Math.max(1.3, Math.min(3, Number(ease.toFixed(2))));
  let repetitions = Math.max(0, Number(card?.repetitions) || 0);
  let lapses = Math.max(0, Number(card?.lapses) || 0);
  let interval = Math.max(0, Number(card?.interval_days ?? card?.intervalDays) || 0);
  if (q < 3) {
    repetitions = 0;
    interval = 1;
    lapses += 1;
  } else {
    interval = repetitions === 0 ? 1 : repetitions === 1 ? 6 : Math.max(1, Math.round(interval * ease));
    repetitions += 1;
  }
  const reviewedAt = new Date(now);
  const dueAt = new Date(reviewedAt.getTime() + interval * 86400000);
  return { easeFactor: ease, repetitions, lapses, intervalDays: interval, lastReviewedAt: reviewedAt.toISOString(), dueAt: dueAt.toISOString() };
}

export function extractFlashcards(document) {
  if (!document || typeof document !== "object") return [];
  const cards = [];
  for (const block of Array.isArray(document.blocks) ? document.blocks : []) {
    if (block?.type !== "important_questions" || !Array.isArray(block.items)) continue;
    for (const item of block.items) {
      const prompt = textValue(item?.question, 700);
      const answer = textValue(item?.answer, 3500);
      if (prompt.length >= 5 && answer.length >= 5) cards.push({ prompt, answer });
    }
  }
  const title = textValue(document.title, 180);
  const summary = textValue(document.summary, 3500);
  if (title && summary.length >= 20) cards.push({ prompt: "Summarize: " + title, answer: summary });
  const seen = new Set();
  return cards.filter((card) => {
    const key = card.prompt.toLocaleLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  }).slice(0, 40);
}

export async function ensurePhase6Schema(db) {
  if (!db || PHASE6_DONE.has(db)) return;
  const statements = [
    "CREATE TABLE IF NOT EXISTS learning_activity (id TEXT PRIMARY KEY NOT NULL, user_id TEXT NOT NULL, subject_code TEXT, topic_key TEXT, activity_type TEXT NOT NULL, duration_seconds INTEGER NOT NULL DEFAULT 0, score REAL, metadata_json TEXT NOT NULL DEFAULT '{}', created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')))",
    "CREATE INDEX IF NOT EXISTS idx_learning_user_created ON learning_activity(user_id, created_at DESC)",
    "CREATE INDEX IF NOT EXISTS idx_learning_user_topic ON learning_activity(user_id, subject_code, topic_key, activity_type)",
    "CREATE TABLE IF NOT EXISTS revision_cards (id TEXT PRIMARY KEY NOT NULL, user_id TEXT NOT NULL, subject_code TEXT NOT NULL, topic_key TEXT NOT NULL, prompt TEXT NOT NULL, answer TEXT NOT NULL, due_at TEXT NOT NULL, interval_days INTEGER NOT NULL DEFAULT 0, ease_factor REAL NOT NULL DEFAULT 2.5, repetitions INTEGER NOT NULL DEFAULT 0, lapses INTEGER NOT NULL DEFAULT 0, last_reviewed_at TEXT, source_content_id TEXT, source_updated_at TEXT, created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')), updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')))",
    "CREATE UNIQUE INDEX IF NOT EXISTS idx_revision_card_identity ON revision_cards(user_id, subject_code, topic_key, prompt)",
    "CREATE INDEX IF NOT EXISTS idx_revision_due ON revision_cards(user_id, due_at)",
    "CREATE TABLE IF NOT EXISTS community_discussions (id TEXT PRIMARY KEY NOT NULL, user_id TEXT NOT NULL, author_name TEXT NOT NULL, subject_code TEXT NOT NULL, topic_key TEXT, title TEXT NOT NULL, body TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending', upvotes INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')), updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')))",
    "CREATE INDEX IF NOT EXISTS idx_discussions_course_status ON community_discussions(subject_code, status, created_at DESC)",
    "CREATE TABLE IF NOT EXISTS community_votes (user_id TEXT NOT NULL, discussion_id TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')), PRIMARY KEY(user_id, discussion_id))",
    "CREATE TABLE IF NOT EXISTS community_reports (id TEXT PRIMARY KEY NOT NULL, discussion_id TEXT NOT NULL, reporter_id TEXT NOT NULL, reason TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'open', created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')))",
    "CREATE UNIQUE INDEX IF NOT EXISTS idx_community_report_unique ON community_reports(discussion_id, reporter_id)",
    "CREATE INDEX IF NOT EXISTS idx_community_reports_status ON community_reports(status, created_at DESC)"
  ];
  for (const sql of statements) await db.prepare(sql).run();
  PHASE6_DONE.add(db);
}

async function getStudent(request, env, helpers) {
  const user = await helpers.identity(request);
  if (!user?.id) return { response: helpers.json({ error: "authentication_required" }, 401, request) };
  const profile = await helpers.ensureUserProfile(env.DB, env, user);
  if (profile?.isRestricted) return { response: helpers.json({ error: "account_restricted" }, 403, request) };
  return { user, profile };
}

async function recordActivity(db, userId, item) {
  await db.prepare("INSERT INTO learning_activity (id,user_id,subject_code,topic_key,activity_type,duration_seconds,score,metadata_json) VALUES (?,?,?,?,?,?,?,?)")
    .bind("act_" + crypto.randomUUID().slice(0, 16), userId, item.subjectCode || null, item.topicKey || null, item.activityType, item.durationSeconds || 0, item.score ?? null, JSON.stringify(item.metadata || {}).slice(0, 2000)).run();
}

export async function handlePublicPhase6(request, env, path, helpers) {
  const isRoute = path.startsWith("/v1/learning/") || path.startsWith("/v1/revision/") || path.startsWith("/v1/community/");
  if (!isRoute || !env?.DB) return null;
  await ensurePhase2Schema(env.DB);
  await ensurePhase6Schema(env.DB);
  const session = await getStudent(request, env, helpers);
  if (session.response) return session.response;
  const userId = session.user.id;

  if (path === "/v1/learning/summary" && request.method === "GET") {
    const days = Math.max(7, Math.min(90, Number(new URL(request.url).searchParams.get("days")) || 30));
    const cutoff = new Date(Date.now() - days * 86400000).toISOString();
    const [byType, completions, study, quiz, due, totalCards, recent] = await Promise.all([
      env.DB.prepare("SELECT activity_type,COUNT(*) AS total FROM learning_activity WHERE user_id=? AND created_at>=? GROUP BY activity_type").bind(userId, cutoff).all(),
      env.DB.prepare("SELECT COUNT(*) AS total FROM learning_activity WHERE user_id=? AND activity_type='topic_completed' AND created_at>=?").bind(userId, cutoff).first(),
      env.DB.prepare("SELECT COALESCE(SUM(duration_seconds),0) AS seconds FROM learning_activity WHERE user_id=? AND created_at>=?").bind(userId, cutoff).first(),
      env.DB.prepare("SELECT COUNT(*) AS attempts,ROUND(AVG(score*100.0/NULLIF(total,0)),1) AS average_percent FROM quiz_attempts WHERE user_id=? AND created_at>=?").bind(userId, cutoff).first(),
      env.DB.prepare("SELECT COUNT(*) AS total FROM revision_cards WHERE user_id=? AND due_at<=?").bind(userId, new Date().toISOString()).first(),
      env.DB.prepare("SELECT COUNT(*) AS total FROM revision_cards WHERE user_id=?").bind(userId).first(),
      env.DB.prepare("SELECT activity_type,subject_code,topic_key,duration_seconds,score,created_at FROM learning_activity WHERE user_id=? ORDER BY created_at DESC LIMIT 12").bind(userId).all()
    ]);
    return helpers.json({
      rangeDays: days,
      activityByType: byType.results || [],
      topicCompletions: Number(completions?.total || 0),
      studyMinutes: Math.round(Number(study?.seconds || 0) / 60),
      quizAttempts: Number(quiz?.attempts || 0),
      quizAveragePercent: quiz?.average_percent == null ? null : Number(quiz.average_percent),
      dueRevisionCount: Number(due?.total || 0),
      revisionCardCount: Number(totalCards?.total || 0),
      recentActivity: recent.results || []
    }, 200, request);
  }

  if (path === "/v1/learning/activity" && request.method === "POST") {
    const body = await helpers.readBody(request);
    const activityType = textValue(body.activityType, 32);
    const subjectCode = textValue(body.subjectCode, 16).toUpperCase();
    const topicKey = textValue(body.topicKey, 120);
    if (!EVENT_TYPES.has(activityType)) return helpers.json({ error: "invalid_activity_type" }, 400, request);
    if (subjectCode && !CODE_RE.test(subjectCode)) return helpers.json({ error: "invalid_subject_code" }, 400, request);
    if (topicKey && !KEY_RE.test(topicKey)) return helpers.json({ error: "invalid_topic_key" }, 400, request);
    const durationSeconds = Math.max(0, Math.min(3600, Math.floor(Number(body.durationSeconds) || 0)));
    const score = body.score == null ? null : Number(body.score);
    if (score != null && (!Number.isFinite(score) || score < 0 || score > 100)) return helpers.json({ error: "invalid_score" }, 400, request);
    const today = new Date(Date.now() - 86400000).toISOString();
    const count = await env.DB.prepare("SELECT COUNT(*) AS total FROM learning_activity WHERE user_id=? AND created_at>=?").bind(userId, today).first();
    if (Number(count?.total || 0) >= 500) return helpers.json({ error: "activity_limit_reached" }, 429, request);
    await recordActivity(env.DB, userId, { activityType, subjectCode, topicKey, durationSeconds, score, metadata: body.metadata && typeof body.metadata === "object" ? body.metadata : {} });
    return helpers.json({ ok: true }, 201, request);
  }

  if (path === "/v1/revision/queue" && request.method === "GET") {
    const rows = await env.DB.prepare("SELECT id,subject_code,topic_key,prompt,answer,due_at,interval_days,repetitions,lapses FROM revision_cards WHERE user_id=? AND due_at<=? ORDER BY due_at ASC LIMIT 40").bind(userId, new Date().toISOString()).all();
    return helpers.json({ cards: rows.results || [], dueCount: (rows.results || []).length }, 200, request);
  }

  if (path === "/v1/revision/generate" && request.method === "POST") {
    const body = await helpers.readBody(request);
    const subjectCode = textValue(body.subjectCode, 16).toUpperCase();
    const topicKey = textValue(body.topicKey, 120);
    if (!CODE_RE.test(subjectCode) || !KEY_RE.test(topicKey)) return helpers.json({ error: "invalid_topic_reference" }, 400, request);
    const note = await env.DB.prepare("SELECT id,published_json,published_at FROM topic_content WHERE subject_code=? AND topic_key=? AND published_json IS NOT NULL").bind(subjectCode, topicKey).first();
    if (!note) return helpers.json({ error: "published_note_not_found" }, 404, request);
    const cards = extractFlashcards(safeParse(note.published_json, null));
    if (!cards.length) return helpers.json({ error: "no_flashcard_source_in_published_note" }, 422, request);
    for (const card of cards) {
      await env.DB.prepare("INSERT INTO revision_cards (id,user_id,subject_code,topic_key,prompt,answer,due_at,source_content_id,source_updated_at) VALUES (?,?,?,?,?,?,?,?,?) ON CONFLICT(user_id,subject_code,topic_key,prompt) DO UPDATE SET answer=excluded.answer,source_content_id=excluded.source_content_id,source_updated_at=excluded.source_updated_at,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')")
        .bind("fc_" + crypto.randomUUID().slice(0, 16), userId, subjectCode, topicKey, card.prompt, card.answer, new Date().toISOString(), note.id, note.published_at || null).run();
    }
    return helpers.json({ ok: true, generated: cards.length }, 201, request);
  }

  if (path === "/v1/revision/review" && request.method === "POST") {
    const body = await helpers.readBody(request);
    const cardId = textValue(body.cardId, 80);
    const quality = Number(body.quality);
    if (!/^fc_[A-Za-z0-9_-]{6,40}$/.test(cardId) || !Number.isInteger(quality) || quality < 0 || quality > 5) return helpers.json({ error: "invalid_review_payload" }, 400, request);
    const card = await env.DB.prepare("SELECT * FROM revision_cards WHERE id=? AND user_id=?").bind(cardId, userId).first();
    if (!card) return helpers.json({ error: "revision_card_not_found" }, 404, request);
    const next = calculateNextReview(card, quality);
    await env.DB.prepare("UPDATE revision_cards SET due_at=?,interval_days=?,ease_factor=?,repetitions=?,lapses=?,last_reviewed_at=?,updated_at=? WHERE id=? AND user_id=?")
      .bind(next.dueAt, next.intervalDays, next.easeFactor, next.repetitions, next.lapses, next.lastReviewedAt, next.lastReviewedAt, cardId, userId).run();
    await recordActivity(env.DB, userId, { activityType: "revision_reviewed", subjectCode: card.subject_code, topicKey: card.topic_key, metadata: { quality } });
    return helpers.json({ ok: true, nextReview: next }, 200, request);
  }

  if (path === "/v1/community/discussions" && request.method === "GET") {
    const subject = textValue(new URL(request.url).searchParams.get("subject"), 16).toUpperCase();
    if (subject && !CODE_RE.test(subject)) return helpers.json({ error: "invalid_subject_code" }, 400, request);
    const rows = await env.DB.prepare("SELECT d.id,d.subject_code,d.topic_key,d.title,d.body,d.author_name,d.upvotes,d.status,d.created_at,EXISTS(SELECT 1 FROM community_votes v WHERE v.discussion_id=d.id AND v.user_id=?) AS voted FROM community_discussions d WHERE (d.status='approved' OR d.user_id=?) AND (?='' OR d.subject_code=?) ORDER BY CASE WHEN d.status='approved' THEN 0 ELSE 1 END,d.upvotes DESC,d.created_at DESC LIMIT 50")
      .bind(userId, userId, subject, subject).all();
    return helpers.json({ discussions: rows.results || [] }, 200, request);
  }

  if (path === "/v1/community/discussions" && request.method === "POST") {
    const body = await helpers.readBody(request);
    const subjectCode = textValue(body.subjectCode, 16).toUpperCase();
    const topicKey = textValue(body.topicKey, 120);
    const title = textValue(body.title, 120);
    const message = textValue(body.body, 4000);
    if (!CODE_RE.test(subjectCode) || title.length < 8 || message.length < 20 || (topicKey && !KEY_RE.test(topicKey))) return helpers.json({ error: "invalid_discussion" }, 400, request);
    const recent = await env.DB.prepare("SELECT COUNT(*) AS total FROM community_discussions WHERE user_id=? AND created_at>=?").bind(userId, new Date(Date.now() - 3600000).toISOString()).first();
    if (Number(recent?.total || 0) >= 5) return helpers.json({ error: "posting_rate_limit_reached" }, 429, request);
    const id = "dsc_" + crypto.randomUUID().slice(0, 16);
    const authorName = textValue(session.profile?.fullName || session.user.user_metadata?.full_name || "TraceLab Student", 80);
    await env.DB.prepare("INSERT INTO community_discussions (id,user_id,author_name,subject_code,topic_key,title,body,status) VALUES (?,?,?,?,?,?,?,'pending')")
      .bind(id, userId, authorName, subjectCode, topicKey || null, title, message).run();
    return helpers.json({ ok: true, id, status: "pending" }, 201, request);
  }

  const vote = path.match(/^\/v1\/community\/discussions\/([A-Za-z0-9_-]+)\/vote$/);
  if (vote && request.method === "POST") {
    const id = vote[1];
    const discussion = await env.DB.prepare("SELECT id FROM community_discussions WHERE id=? AND status='approved'").bind(id).first();
    if (!discussion) return helpers.json({ error: "discussion_not_found" }, 404, request);
    const existing = await env.DB.prepare("SELECT 1 AS voted FROM community_votes WHERE user_id=? AND discussion_id=?").bind(userId, id).first();
    if (existing) {
      await env.DB.prepare("DELETE FROM community_votes WHERE user_id=? AND discussion_id=?").bind(userId, id).run();
      await env.DB.prepare("UPDATE community_discussions SET upvotes=MAX(0,upvotes-1) WHERE id=?").bind(id).run();
      return helpers.json({ ok: true, voted: false }, 200, request);
    }
    const added = await env.DB.prepare("INSERT OR IGNORE INTO community_votes (user_id,discussion_id) VALUES (?,?)").bind(userId, id).run();
    if (Number(added?.meta?.changes || 0) > 0) await env.DB.prepare("UPDATE community_discussions SET upvotes=upvotes+1,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?").bind(id).run();
    return helpers.json({ ok: true, voted: true }, 200, request);
  }

  const report = path.match(/^\/v1\/community\/discussions\/([A-Za-z0-9_-]+)\/report$/);
  if (report && request.method === "POST") {
    const body = await helpers.readBody(request);
    const reason = textValue(body.reason, 300);
    if (reason.length < 10) return helpers.json({ error: "report_reason_too_short" }, 400, request);
    const discussion = await env.DB.prepare("SELECT id FROM community_discussions WHERE id=? AND status='approved'").bind(report[1]).first();
    if (!discussion) return helpers.json({ error: "discussion_not_found" }, 404, request);
    try {
      await env.DB.prepare("INSERT INTO community_reports (id,discussion_id,reporter_id,reason) VALUES (?,?,?,?)")
        .bind("rep_" + crypto.randomUUID().slice(0, 16), report[1], userId, reason).run();
    } catch { return helpers.json({ error: "already_reported" }, 409, request); }
    return helpers.json({ ok: true }, 201, request);
  }
  return null;
}

export async function handleAdminPhase6(request, env, url, path, actor, helpers) {
  const supported = path === "/v1/admin/content-quality" || path === "/v1/admin/global-search" || path === "/v1/admin/community/moderation" || /^\/v1\/admin\/community\/discussions\/[A-Za-z0-9_-]+$/.test(path);
  if (!supported || !env?.DB) return null;
  await ensurePhase2Schema(env.DB);
  await ensurePhase6Schema(env.DB);

  if (path === "/v1/admin/content-quality" && request.method === "GET") {
    if (!profileHasPermission(actor, "notes:edit") && !profileHasPermission(actor, "curriculum:edit") && !profileHasPermission(actor, "analytics:view")) return helpers.json({ error: "forbidden_permission" }, 403, request);
    const issues = [];
    const notes = await env.DB.prepare("SELECT id,subject_code,topic_key,title,published_json FROM topic_content WHERE published_json IS NOT NULL LIMIT 1500").all();
    for (const row of notes.results || []) {
      const doc = safeParse(row.published_json, null);
      const base = { resourceType: "topic_content", resourceId: row.subject_code + "::" + row.topic_key, subjectCode: row.subject_code, topicKey: row.topic_key, title: row.title };
      if (!doc || typeof doc !== "object") {
        issues.push({ ...base, code: "invalid_json", severity: "high", message: "Published note JSON is invalid." });
        continue;
      }
      const blocks = Array.isArray(doc.blocks) ? doc.blocks : [];
      if (!blocks.length && !textValue(doc.introduction, 1) && !textValue(doc.summary, 1)) issues.push({ ...base, code: "empty_note", severity: "high", message: "Published note has no meaningful content." });
      for (const block of blocks) {
        if (block?.type === "image" && block.url && !textValue(block.alt, 1)) issues.push({ ...base, code: "missing_alt", severity: "medium", message: "An image is missing alternative text." });
        if (block?.type === "important_questions" && Array.isArray(block.items)) for (const item of block.items) if (textValue(item?.question, 1) && !textValue(item?.answer, 1)) issues.push({ ...base, code: "missing_answer", severity: "high", message: "An important question has no answer." });
        for (const target of [block?.url, block?.link, block?.href]) if (typeof target === "string" && /^(javascript:|data:text\/html)/i.test(target.trim())) issues.push({ ...base, code: "unsafe_link", severity: "high", message: "A content block uses a disallowed URL scheme." });
      }
    }
    const duplicates = await env.DB.prepare("SELECT c.subject_code,t.title,COUNT(*) AS total FROM course_topics t JOIN courses c ON c.id=t.course_id GROUP BY c.subject_code,lower(trim(t.title)) HAVING COUNT(*)>1 LIMIT 100").all();
    for (const row of duplicates.results || []) issues.push({ resourceType: "course_topic", resourceId: row.subject_code, title: row.title, code: "duplicate_topic", severity: "low", message: "This course has " + row.total + " topics with the same title." });
    const orphaned = await env.DB.prepare("SELECT tc.subject_code,tc.topic_key,tc.title FROM topic_content tc LEFT JOIN courses c ON c.subject_code=tc.subject_code LEFT JOIN course_topics t ON t.course_id=c.id AND t.topic_key=tc.topic_key WHERE t.id IS NULL LIMIT 100").all();
    for (const row of orphaned.results || []) issues.push({ resourceType: "topic_content", resourceId: row.subject_code + "::" + row.topic_key, title: row.title, code: "orphaned_note", severity: "medium", message: "This note is not linked to an existing curriculum topic." });
    const media = await env.DB.prepare("SELECT id,filename FROM media_assets WHERE trim(COALESCE(alt_text,''))='' LIMIT 100").all().catch(() => ({ results: [] }));
    for (const row of media.results || []) issues.push({ resourceType: "media_asset", resourceId: row.id, title: row.filename, code: "media_alt_missing", severity: "medium", message: "Media asset is missing alternative text." });
    return helpers.json({ generatedAt: new Date().toISOString(), scannedNotes: (notes.results || []).length, issueCount: issues.length, issues: issues.slice(0, 250) }, 200, request);
  }

  if (path === "/v1/admin/global-search" && request.method === "GET") {
    if (!profileHasPermission(actor, "command:view")) return helpers.json({ error: "forbidden_permission" }, 403, request);
    const query = textValue(url.searchParams.get("q"), 80).replace(/[%_]/g, "");
    if (query.length < 2) return helpers.json({ query, results: [] }, 200, request);
    const like = "%" + query + "%";
    const results = [];
    const add = async (kind, sql, values) => {
      if (results.length >= 40) return;
      const rows = await env.DB.prepare(sql).bind(...values).all().catch(() => ({ results: [] }));
      for (const row of rows.results || []) if (results.length < 40) results.push({ kind, ...row });
    };
    await add("course", "SELECT subject_code AS id,title,description AS excerpt FROM courses WHERE subject_code LIKE ? OR title LIKE ? LIMIT 8", [like, like]);
    await add("unit", "SELECT u.id,c.subject_code,u.title,u.description AS excerpt FROM course_units u JOIN courses c ON c.id=u.course_id WHERE u.title LIKE ? OR u.description LIKE ? LIMIT 8", [like, like]);
    await add("topic", "SELECT t.id,c.subject_code,t.topic_key,t.title,t.difficulty AS excerpt FROM course_topics t JOIN courses c ON c.id=t.course_id WHERE t.title LIKE ? OR t.topic_key LIKE ? LIMIT 10", [like, like]);
    await add("note", "SELECT id,subject_code,topic_key,title,draft_status AS excerpt FROM topic_content WHERE title LIKE ? OR subject_code LIKE ? LIMIT 8", [like, like]);
    await add("question", "SELECT id,subject_code,question AS title,explanation AS excerpt FROM quiz_questions WHERE question LIKE ? OR explanation LIKE ? LIMIT 8", [like, like]);
    if (profileHasPermission(actor, "media:edit")) await add("media", "SELECT id,filename AS title,folder AS excerpt FROM media_assets WHERE filename LIKE ? OR folder LIKE ? LIMIT 6", [like, like]);
    if (profileHasPermission(actor, "users:view")) await add("student", "SELECT user_id AS id,full_name AS title,email AS excerpt FROM user_profiles WHERE email LIKE ? OR full_name LIKE ? LIMIT 8", [like, like]);
    if (profileHasPermission(actor, "audit:view")) await add("audit", "SELECT id,action AS title,resource_type || ':' || COALESCE(resource_id,'') AS excerpt FROM admin_audit_logs WHERE action LIKE ? OR resource_id LIKE ? LIMIT 6", [like, like]);
    return helpers.json({ query, results }, 200, request);
  }

  if (path === "/v1/admin/community/moderation" && request.method === "GET") {
    if (!profileHasPermission(actor, "notes:moderate")) return helpers.json({ error: "forbidden_permission" }, 403, request);
    const rows = await env.DB.prepare("SELECT d.id,d.subject_code,d.topic_key,d.title,d.body,d.author_name,d.status,d.created_at,(SELECT COUNT(*) FROM community_reports r WHERE r.discussion_id=d.id AND r.status='open') AS report_count FROM community_discussions d WHERE d.status='pending' OR EXISTS(SELECT 1 FROM community_reports r WHERE r.discussion_id=d.id AND r.status='open') ORDER BY report_count DESC,d.created_at ASC LIMIT 100").all();
    return helpers.json({ discussions: rows.results || [] }, 200, request);
  }

  const moderation = path.match(/^\/v1\/admin\/community\/discussions\/([A-Za-z0-9_-]+)$/);
  if (moderation && request.method === "PATCH") {
    if (!profileHasPermission(actor, "notes:moderate")) return helpers.json({ error: "forbidden_permission" }, 403, request);
    const body = await helpers.readBody(request);
    const status = ["approved", "rejected", "hidden"].includes(body.status) ? body.status : "";
    if (!status) return helpers.json({ error: "invalid_moderation_status" }, 400, request);
    const id = moderation[1];
    const before = await env.DB.prepare("SELECT status FROM community_discussions WHERE id=?").bind(id).first();
    if (!before) return helpers.json({ error: "discussion_not_found" }, 404, request);
    await env.DB.prepare("UPDATE community_discussions SET status=?,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?").bind(status, id).run();
    await env.DB.prepare("UPDATE community_reports SET status='resolved' WHERE discussion_id=? AND status='open'").bind(id).run();
    await recordAuditLog(env.DB, actor, { action: "community.moderate", resourceType: "community_discussion", resourceId: id, previousValue: before, newValue: { status } });
    return helpers.json({ ok: true, id, status }, 200, request);
  }
  return null;
}
