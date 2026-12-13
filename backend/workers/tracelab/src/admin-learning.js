import { profileHasPermission, createRevision, recordAuditLog } from "./admin-core.js";

const DEFAULT_COMPILER_AI_CONFIG = {
  compilerEnabled: true,
  aiEnabled: true,
  preferredProvider: "gemini-2.5-flash",
  rateLimitPerHour: 40,
  systemPromptPrefix: "You are TraceLab AI Bot inside a Computer Science coding studio. Focus on step-by-step clarity, edge cases, and accurate complexity bounds.",
  supportedLanguages: [
    { id: "cpp", label: "C++ 17", enabled: true, starterCode: "#include <iostream>\nusing namespace std;\nint main() {\n    cout << \"Hello TraceLab\";\n    return 0;\n}" },
    { id: "c", label: "C (GCC)", enabled: true, starterCode: "#include <stdio.h>\nint main() {\n    printf(\"Hello TraceLab\\n\");\n    return 0;\n}" },
    { id: "python", label: "Python 3", enabled: true, starterCode: "print('Hello TraceLab')" },
    { id: "java", label: "Java 17", enabled: true, starterCode: "public class Main {\n    public static void main(String[] args) {\n        System.out.println(\"Hello TraceLab\");\n    }\n}" },
    { id: "javascript", label: "JavaScript", enabled: true, starterCode: "console.log('Hello TraceLab');" }
  ]
};

function safeParse(raw, fallback) {
  if (!raw || typeof raw !== "string") return fallback;
  try { return JSON.parse(raw); } catch { return fallback; }
}

const p4SchemaDone = new WeakSet();

export async function ensurePhase4Schema(db) {
  if (!db || p4SchemaDone.has(db)) return;
  const stmts = [
    `CREATE TABLE IF NOT EXISTS visualizer_configs (
      id TEXT PRIMARY KEY,
      subject_code TEXT NOT NULL,
      topic_key TEXT NOT NULL,
      title TEXT NOT NULL DEFAULT '',
      description TEXT NOT NULL DEFAULT '',
      instructions TEXT NOT NULL DEFAULT '',
      example_inputs_json TEXT NOT NULL DEFAULT '[]',
      default_values_json TEXT NOT NULL DEFAULT '{}',
      step_explanations_json TEXT NOT NULL DEFAULT '[]',
      walkthrough_json TEXT NOT NULL DEFAULT '[]',
      speed_presets_json TEXT NOT NULL DEFAULT '[0.5, 1, 1.5, 2]',
      is_enabled INTEGER NOT NULL DEFAULT 1,
      is_visible INTEGER NOT NULL DEFAULT 1,
      status TEXT NOT NULL DEFAULT 'published',
      updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      updated_by TEXT,
      UNIQUE(subject_code, topic_key)
    )`,
    `CREATE TABLE IF NOT EXISTS exam_sets (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      subject_code TEXT NOT NULL,
      exam_type TEXT NOT NULL DEFAULT 'mock',
      description TEXT NOT NULL DEFAULT '',
      duration_minutes INTEGER NOT NULL DEFAULT 30,
      total_marks INTEGER NOT NULL DEFAULT 50,
      negative_marking REAL NOT NULL DEFAULT 0,
      scheduled_start TEXT,
      scheduled_end TEXT,
      status TEXT NOT NULL DEFAULT 'published',
      question_ids_json TEXT NOT NULL DEFAULT '[]',
      created_by TEXT,
      updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    )`,
    `CREATE TABLE IF NOT EXISTS interview_questions (
      id TEXT PRIMARY KEY,
      subject_code TEXT NOT NULL DEFAULT 'CSE205',
      difficulty TEXT NOT NULL DEFAULT 'Medium',
      question TEXT NOT NULL,
      answer TEXT NOT NULL,
      tags TEXT NOT NULL DEFAULT '',
      is_published INTEGER NOT NULL DEFAULT 1,
      created_by TEXT,
      updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    )`,
    `CREATE TABLE IF NOT EXISTS ai_usage_logs (
      id TEXT PRIMARY KEY,
      user_id TEXT,
      action_type TEXT NOT NULL,
      language TEXT,
      provider TEXT,
      status TEXT NOT NULL DEFAULT 'ok',
      error_message TEXT,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    )`,
    `CREATE INDEX IF NOT EXISTS idx_ai_usage_created ON ai_usage_logs(created_at DESC)`
  ];
  if (typeof db.batch === "function") {
    await db.batch(stmts.map((s) => db.prepare(s))).catch(async () => {
      for (const s of stmts) await db.prepare(s).run().catch(() => {});
    });
  } else {
    for (const s of stmts) {
      await db.prepare(s).run().catch(() => {});
    }
  }
  const safeAlters = [
    `ALTER TABLE quiz_questions ADD COLUMN question_type TEXT DEFAULT 'mcq'`,
    `ALTER TABLE quiz_questions ADD COLUMN sample_answer TEXT DEFAULT ''`,
    `ALTER TABLE quiz_questions ADD COLUMN difficulty TEXT DEFAULT 'Medium'`,
    `ALTER TABLE quiz_questions ADD COLUMN status TEXT DEFAULT 'published'`,
    `ALTER TABLE quiz_questions ADD COLUMN topic_key TEXT DEFAULT ''`,
    `ALTER TABLE daily_problems ADD COLUMN status TEXT DEFAULT 'published'`,
    `ALTER TABLE daily_gems ADD COLUMN status TEXT DEFAULT 'published'`
  ];
  for (const sql of safeAlters) {
    await db.prepare(sql).run().catch(() => {});
  }
  p4SchemaDone.add(db);
}

export async function logCompilerAiUsage(db, { userId = null, actionType, language = null, provider = null, status = "ok", errorMessage = null }) {
  if (!db) return;
  try {
    await ensurePhase4Schema(db);
    await db.prepare(
      `INSERT INTO ai_usage_logs (id, user_id, action_type, language, provider, status, error_message) VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).bind("ai_" + crypto.randomUUID().slice(0, 10), userId, actionType, language, provider, status, errorMessage ? String(errorMessage).slice(0, 500) : null).run();
  } catch {}
}

export async function getCompilerAiConfig(db) {
  await ensurePhase4Schema(db);
  const row = await db.prepare(`SELECT value_json FROM platform_settings WHERE key = 'compiler_ai_config'`).first().catch(() => null);
  return row?.value_json ? { ...DEFAULT_COMPILER_AI_CONFIG, ...safeParse(row.value_json, {}) } : DEFAULT_COMPILER_AI_CONFIG;
}

export async function handlePublicPhase4(request, env, path, { json }) {
  const db = env?.DB;
  if (!db) return null;

  // Public published visualizer configuration for a topic
  const vizMatch = path.match(/^\/v1\/visualizers\/([^/]+)\/([^/]+)$/);
  if (vizMatch && request.method === "GET") {
    await ensurePhase4Schema(db);
    const subjectCode = decodeURIComponent(vizMatch[1]).toUpperCase();
    const topicKey = decodeURIComponent(vizMatch[2]);
    const row = await db.prepare(
      `SELECT * FROM visualizer_configs WHERE subject_code = ? AND topic_key = ? AND status = 'published'`
    ).bind(subjectCode, topicKey).first().catch(() => null);
    if (!row) return json({ configured: false, isEnabled: true, isVisible: true }, 200, request);
    return json({
      configured: true,
      subjectCode: row.subject_code,
      topicKey: row.topic_key,
      title: row.title,
      description: row.description,
      instructions: row.instructions,
      exampleInputs: safeParse(row.example_inputs_json, []),
      defaultValues: safeParse(row.default_values_json, {}),
      stepExplanations: safeParse(row.step_explanations_json, []),
      walkthrough: safeParse(row.walkthrough_json, []),
      speedPresets: safeParse(row.speed_presets_json, [0.5, 1, 1.5, 2]),
      isEnabled: Number(row.is_enabled) === 1,
      isVisible: Number(row.is_visible) === 1
    }, 200, request);
  }

  if (path === "/v1/exam-sets" && request.method === "GET") {
    await ensurePhase4Schema(db);
    const nowIso = new Date().toISOString();
    const rows = (await db.prepare(
      `SELECT * FROM exam_sets WHERE status = 'published' ORDER BY updated_at DESC LIMIT 50`
    ).all().catch(() => ({ results: [] }))).results || [];
    const activeSets = rows.filter((r) => {
      if (r.scheduled_start && r.scheduled_start > nowIso) return false;
      if (r.scheduled_end && r.scheduled_end < nowIso) return false;
      return true;
    }).map((r) => ({
      id: r.id,
      title: r.title,
      subjectCode: r.subject_code,
      examType: r.exam_type,
      description: r.description,
      durationMinutes: Number(r.duration_minutes || 30),
      totalMarks: Number(r.total_marks || 50),
      negativeMarking: Number(r.negative_marking || 0),
      scheduledStart: r.scheduled_start,
      scheduledEnd: r.scheduled_end,
      questionIds: safeParse(r.question_ids_json, [])
    }));
    return json({ examSets: activeSets }, 200, request);
  }

  if (path === "/v1/compiler-ai/config" && request.method === "GET") {
    const cfg = await getCompilerAiConfig(db);
    // Explicitly strip internal prompt/secrets from public route
    return json({
      compilerEnabled: cfg.compilerEnabled !== false,
      aiEnabled: cfg.aiEnabled !== false,
      supportedLanguages: (cfg.supportedLanguages || []).filter((l) => l.enabled !== false)
    }, 200, request);
  }

  if (path === "/v1/interview-questions" && request.method === "GET") {
    await ensurePhase4Schema(db);
    const rows = (await db.prepare(
      `SELECT id, subject_code, difficulty, question, answer, tags, updated_at FROM interview_questions WHERE is_published = 1 ORDER BY updated_at DESC LIMIT 120`
    ).all().catch(() => ({ results: [] }))).results || [];
    return json({ questions: rows }, 200, request);
  }

  return null;
}

export async function handleAdminPhase4(request, env, url, path, actor, { json, readBody }) {
  const db = env?.DB;
  if (!db) return json({ error: "D1 database binding missing" }, 503, request);
  await ensurePhase4Schema(db);

  const deny = (perm) => {
    if (!actor?.isAdmin) return json({ error: "Admin authentication required" }, actor?.isSignedIn ? 403 : 401, request);
    if (perm && !profileHasPermission(actor, perm)) {
      return json({ error: "forbidden_permission", requiredPermission: perm, role: actor.roleKey }, 403, request);
    }
    return null;
  };

  // ==================================================================
  // 1. Visualizers & Labs Manager
  // ==================================================================
  if (path === "/v1/admin/visualizers" && request.method === "GET") {
    const blocked = deny("command:view");
    if (blocked) return blocked;
    const rows = (await db.prepare(`SELECT * FROM visualizer_configs ORDER BY updated_at DESC LIMIT 150`).all().catch(() => ({ results: [] }))).results || [];
    return json({ visualizers: rows.map((r) => ({
      id: r.id,
      subjectCode: r.subject_code,
      topicKey: r.topic_key,
      title: r.title,
      description: r.description,
      instructions: r.instructions,
      exampleInputs: safeParse(r.example_inputs_json, []),
      defaultValues: safeParse(r.default_values_json, {}),
      stepExplanations: safeParse(r.step_explanations_json, []),
      walkthrough: safeParse(r.walkthrough_json, []),
      speedPresets: safeParse(r.speed_presets_json, [0.5, 1, 1.5, 2]),
      isEnabled: Number(r.is_enabled) === 1,
      isVisible: Number(r.is_visible) === 1,
      status: r.status,
      updatedAt: r.updated_at
    })) }, 200, request);
  }

  const vizAdminMatch = path.match(/^\/v1\/admin\/visualizers\/([^/]+)\/([^/]+)$/);
  if (vizAdminMatch && request.method === "PUT") {
    const blocked = deny("visualizers:edit");
    if (blocked) return blocked;
    const subjectCode = decodeURIComponent(vizAdminMatch[1]).toUpperCase();
    const topicKey = decodeURIComponent(vizAdminMatch[2]);
    const body = await readBody(request);
    const id = `viz_${subjectCode.toLowerCase()}_${topicKey.replace(/[^a-zA-Z0-9_-]/g, "_")}`;
    const status = body.status === "draft" ? "draft" : "published";
    const speedPresets = Array.isArray(body.speedPresets) ? body.speedPresets.map((n) => Number(n)).filter((n) => n > 0 && n <= 4) : [0.5, 1, 1.5, 2];

    await db.prepare(
      `INSERT INTO visualizer_configs
       (id, subject_code, topic_key, title, description, instructions, example_inputs_json, default_values_json, step_explanations_json, walkthrough_json, speed_presets_json, is_enabled, is_visible, status, updated_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(subject_code, topic_key) DO UPDATE SET
         title = excluded.title,
         description = excluded.description,
         instructions = excluded.instructions,
         example_inputs_json = excluded.example_inputs_json,
         default_values_json = excluded.default_values_json,
         step_explanations_json = excluded.step_explanations_json,
         walkthrough_json = excluded.walkthrough_json,
         speed_presets_json = excluded.speed_presets_json,
         is_enabled = excluded.is_enabled,
         is_visible = excluded.is_visible,
         status = excluded.status,
         updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now'),
         updated_by = excluded.updated_by`
    ).bind(
      id,
      subjectCode,
      topicKey,
      String(body.title || "").trim().slice(0, 160),
      String(body.description || "").slice(0, 500),
      String(body.instructions || "").slice(0, 1000),
      JSON.stringify(Array.isArray(body.exampleInputs) ? body.exampleInputs.slice(0, 20) : []),
      JSON.stringify(body.defaultValues && typeof body.defaultValues === "object" ? body.defaultValues : {}),
      JSON.stringify(Array.isArray(body.stepExplanations) ? body.stepExplanations.slice(0, 40) : []),
      JSON.stringify(Array.isArray(body.walkthrough) ? body.walkthrough.slice(0, 40) : []),
      JSON.stringify(speedPresets.length ? speedPresets : [0.5, 1, 1.5, 2]),
      body.isEnabled === false ? 0 : 1,
      body.isVisible === false ? 0 : 1,
      status,
      actor.email || actor.userId
    ).run();

    const rev = await createRevision(db, actor, {
      resourceType: "visualizer_config",
      resourceId: `${subjectCode}::${topicKey}`,
      status,
      snapshot: body,
      summary: `Updated visualizer config for ${subjectCode} ${topicKey}`
    });
    await recordAuditLog(db, actor, {
      action: "visualizer.upsert",
      resourceType: "visualizer_config",
      resourceId: `${subjectCode}::${topicKey}`,
      status,
      newValue: { isEnabled: body.isEnabled !== false, status, revisionId: rev.id }
    });
    return json({ ok: true, id, revision: rev }, 200, request);
  }

  // ==================================================================
  // 2. Exam & Assessment Manager
  // ==================================================================
  if (path === "/v1/admin/exams/summary" && request.method === "GET") {
    const blocked = deny("command:view");
    if (blocked) return blocked;
    const subject = (url.searchParams.get("subject") || "ALL").toUpperCase();
    const qSql = subject !== "ALL"
      ? `SELECT * FROM quiz_questions WHERE subject_code = ? ORDER BY created_at DESC LIMIT 200`
      : `SELECT * FROM quiz_questions ORDER BY created_at DESC LIMIT 200`;
    const qRows = (await (subject !== "ALL" ? db.prepare(qSql).bind(subject) : db.prepare(qSql)).all().catch(() => ({ results: [] }))).results || [];
    const examSets = (await db.prepare(`SELECT * FROM exam_sets ORDER BY updated_at DESC LIMIT 100`).all().catch(() => ({ results: [] }))).results || [];
    const attemptsBySubject = (await db.prepare(
      `SELECT subject_code, COUNT(*) AS attempts, ROUND(AVG(score * 100.0 / NULLIF(total, 0)), 1) AS avgPct, SUM(points_earned) AS totalPoints
       FROM quiz_attempts GROUP BY subject_code ORDER BY attempts DESC`
    ).all().catch(() => ({ results: [] }))).results || [];

    return json({
      questions: qRows.map((q) => ({
        ...q,
        options: safeParse(q.options_json, [])
      })),
      examSets: examSets.map((es) => ({
        ...es,
        questionIds: safeParse(es.question_ids_json, [])
      })),
      analytics: attemptsBySubject
    }, 200, request);
  }

  const quizPatchMatch = path.match(/^\/v1\/admin\/quizzes\/([A-Za-z0-9_-]+)$/);
  if (quizPatchMatch && request.method === "PATCH") {
    const blocked = deny("exams:edit");
    if (blocked) return blocked;
    const id = quizPatchMatch[1];
    const ex = await db.prepare(`SELECT * FROM quiz_questions WHERE id = ?`).bind(id).first().catch(() => null);
    if (!ex) return json({ error: "question_not_found" }, 404, request);
    const body = await readBody(request);
    const question = body.question !== undefined ? String(body.question).trim() : ex.question;
    const subjectCode = body.subjectCode !== undefined ? String(body.subjectCode).trim().toUpperCase() : ex.subject_code;
    const unitIndex = body.unitIndex !== undefined ? Number(body.unitIndex) : ex.unit_index;
    const optionsJson = Array.isArray(body.options) ? JSON.stringify(body.options.map((x) => String(x).trim())) : ex.options_json;
    const correctIndex = body.correctIndex !== undefined ? Number(body.correctIndex) : ex.correct_index;
    const explanation = body.explanation !== undefined ? String(body.explanation) : ex.explanation;
    const points = body.points !== undefined ? Math.max(1, Math.min(100, Number(body.points))) : ex.points;
    const questionType = body.questionType !== undefined ? (body.questionType === "descriptive" ? "descriptive" : "mcq") : (ex.question_type || "mcq");
    const sampleAnswer = body.sampleAnswer !== undefined ? String(body.sampleAnswer) : (ex.sample_answer || "");
    const status = body.status === "draft" ? "draft" : "published";

    await db.prepare(
      `UPDATE quiz_questions SET subject_code = ?, unit_index = ?, question = ?, options_json = ?, correct_index = ?, explanation = ?, points = ?, question_type = ?, sample_answer = ?, status = ? WHERE id = ?`
    ).bind(subjectCode, unitIndex, question, optionsJson, correctIndex, explanation, points, questionType, sampleAnswer, status, id).run();

    await recordAuditLog(db, actor, { action: "quiz.update", resourceType: "quiz_question", resourceId: id, status, newValue: { subjectCode, questionType, points } });
    return json({ ok: true }, 200, request);
  }

  if (path === "/v1/admin/quizzes/import" && request.method === "POST") {
    const blocked = deny("exams:edit");
    if (blocked) return blocked;
    const body = await readBody(request);
    const items = Array.isArray(body.questions) ? body.questions.slice(0, 100) : [];
    if (!items.length) return json({ error: "questions array required" }, 400, request);
    let inserted = 0;
    const now = new Date().toISOString();
    for (const q of items) {
      const qText = String(q.question || "").trim();
      if (!qText) continue;
      const qType = q.questionType === "descriptive" ? "descriptive" : "mcq";
      const opts = Array.isArray(q.options) ? q.options.map((x) => String(x)) : (qType === "descriptive" ? ["Model Answer"] : []);
      if (qType === "mcq" && opts.length < 2) continue;
      const id = "quiz_" + crypto.randomUUID().slice(0, 12);
      await db.prepare(
        `INSERT INTO quiz_questions (id, subject_code, unit_index, question, options_json, correct_index, explanation, points, question_type, sample_answer, status, created_by, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'published', ?, ?)`
      ).bind(
        id,
        String(q.subjectCode || "CSE205").toUpperCase(),
        Number(q.unitIndex || 0),
        qText,
        JSON.stringify(opts),
        Number(q.correctIndex || 0),
        String(q.explanation || ""),
        Math.max(1, Math.min(100, Number(q.points || 10))),
        qType,
        String(q.sampleAnswer || ""),
        actor.email || actor.userId,
        now
      ).run();
      inserted++;
    }
    await recordAuditLog(db, actor, { action: "quiz.bulk_import", resourceType: "quiz_question", resourceId: "batch", newValue: { inserted } });
    return json({ ok: true, inserted }, 201, request);
  }

  if (path === "/v1/admin/exam-sets" && request.method === "POST") {
    const blocked = deny("exams:edit");
    if (blocked) return blocked;
    const body = await readBody(request);
    const title = String(body.title || "").trim().slice(0, 160);
    if (!title) return json({ error: "Exam title required" }, 400, request);
    const id = "ex_" + crypto.randomUUID().slice(0, 10);
    await db.prepare(
      `INSERT INTO exam_sets (id, title, subject_code, exam_type, description, duration_minutes, total_marks, negative_marking, scheduled_start, scheduled_end, status, question_ids_json, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(
      id,
      title,
      String(body.subjectCode || "ALL").toUpperCase(),
      body.examType === "practice" ? "practice" : "mock",
      String(body.description || "").slice(0, 500),
      Math.max(5, Math.min(300, Number(body.durationMinutes || 30))),
      Math.max(5, Math.min(500, Number(body.totalMarks || 50))),
      Math.max(0, Math.min(5, Number(body.negativeMarking || 0))),
      body.scheduledStart || null,
      body.scheduledEnd || null,
      body.status === "draft" ? "draft" : "published",
      JSON.stringify(Array.isArray(body.questionIds) ? body.questionIds : []),
      actor.email || actor.userId
    ).run();
    await recordAuditLog(db, actor, { action: "exam_set.create", resourceType: "exam_set", resourceId: id, status: body.status || "published", newValue: { title } });
    return json({ ok: true, id }, 201, request);
  }

  const examSetMatch = path.match(/^\/v1\/admin\/exam-sets\/([A-Za-z0-9_-]+)$/);
  if (examSetMatch) {
    const blocked = deny("exams:edit");
    if (blocked) return blocked;
    const id = examSetMatch[1];
    if (request.method === "PATCH") {
      const ex = await db.prepare(`SELECT * FROM exam_sets WHERE id = ?`).bind(id).first().catch(() => null);
      if (!ex) return json({ error: "exam_set_not_found" }, 404, request);
      const body = await readBody(request);
      await db.prepare(
        `UPDATE exam_sets SET title = ?, subject_code = ?, exam_type = ?, description = ?, duration_minutes = ?, total_marks = ?, negative_marking = ?, scheduled_start = ?, scheduled_end = ?, status = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id = ?`
      ).bind(
        String(body.title || ex.title).trim(),
        String(body.subjectCode || ex.subject_code).toUpperCase(),
        body.examType === "practice" ? "practice" : (body.examType === "mock" ? "mock" : ex.exam_type),
        String(body.description ?? ex.description),
        Number(body.durationMinutes ?? ex.duration_minutes),
        Number(body.totalMarks ?? ex.total_marks),
        Number(body.negativeMarking ?? ex.negative_marking),
        body.scheduledStart !== undefined ? body.scheduledStart : ex.scheduled_start,
        body.scheduledEnd !== undefined ? body.scheduledEnd : ex.scheduled_end,
        body.status === "draft" || body.status === "published" ? body.status : ex.status,
        id
      ).run();
      await recordAuditLog(db, actor, { action: "exam_set.update", resourceType: "exam_set", resourceId: id, newValue: body });
      return json({ ok: true }, 200, request);
    }
    if (request.method === "DELETE") {
      await db.prepare(`DELETE FROM exam_sets WHERE id = ?`).bind(id).run();
      await recordAuditLog(db, actor, { action: "exam_set.delete", resourceType: "exam_set", resourceId: id });
      return json({ ok: true }, 200, request);
    }
  }

  // ==================================================================
  // 3. Compiler & AI Manager
  // ==================================================================
  if (path === "/v1/admin/compiler-ai") {
    if (request.method === "GET") {
      const blocked = deny("command:view");
      if (blocked) return blocked;
      const cfg = await getCompilerAiConfig(db);
      const logs = (await db.prepare(`SELECT * FROM ai_usage_logs ORDER BY created_at DESC LIMIT 80`).all().catch(() => ({ results: [] }))).results || [];
      return json({
        config: cfg,
        secretStatus: {
          geminiKeyConfigured: !!env?.GEMINI_API_KEY,
          workersAiBound: !!env?.AI,
          compileUpstreamConfigured: true
        },
        usageLogs: logs
      }, 200, request);
    }
    if (request.method === "PUT") {
      const blocked = deny("compiler:edit");
      if (blocked) return blocked;
      const body = await readBody(request);
      const next = {
        ...DEFAULT_COMPILER_AI_CONFIG,
        ...(body.config || {})
      };
      // Strip any accidental secret fields if submitted
      delete next.geminiApiKey;
      delete next.apiKey;
      await db.prepare(
        `INSERT INTO platform_settings (key, value_json, updated_at) VALUES ('compiler_ai_config', ?, strftime('%Y-%m-%dT%H:%M:%fZ','now'))
         ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at`
      ).bind(JSON.stringify(next)).run();
      await createRevision(db, actor, { resourceType: "platform_setting", resourceId: "compiler_ai_config", status: "published", snapshot: next, summary: "Updated Compiler & AI settings" });
      await recordAuditLog(db, actor, { action: "compiler_ai.update", resourceType: "platform_setting", resourceId: "compiler_ai_config", newValue: { compilerEnabled: next.compilerEnabled, aiEnabled: next.aiEnabled, preferredProvider: next.preferredProvider } });
      return json({ ok: true, config: next }, 200, request);
    }
  }

  // ==================================================================
  // 4. Daily Learning Manager (Problems, Submissions, Gems, Interview Qs)
  // ==================================================================
  if (path === "/v1/admin/daily-learning" && request.method === "GET") {
    const blocked = deny("command:view");
    if (blocked) return blocked;
    const [problems, submissions, gems, interviewQs] = await Promise.all([
      db.prepare(`SELECT * FROM daily_problems ORDER BY active_date DESC LIMIT 60`).all().catch(() => ({ results: [] })),
      db.prepare(`SELECT s.*, p.email, p.full_name FROM daily_problem_submissions s LEFT JOIN user_profiles p ON p.user_id = s.user_id ORDER BY s.submitted_at DESC LIMIT 80`).all().catch(() => ({ results: [] })),
      db.prepare(`SELECT * FROM daily_gems ORDER BY active_date DESC LIMIT 60`).all().catch(() => ({ results: [] })),
      db.prepare(`SELECT * FROM interview_questions ORDER BY updated_at DESC LIMIT 120`).all().catch(() => ({ results: [] })),
    ]);
    return json({
      problems: problems.results || [],
      submissions: submissions.results || [],
      gems: gems.results || [],
      interviewQuestions: interviewQs.results || []
    }, 200, request);
  }

  const dpDelMatch = path.match(/^\/v1\/admin\/daily-problem\/([A-Za-z0-9_-]+)$/);
  if (dpDelMatch && request.method === "DELETE") {
    const blocked = deny("daily:edit");
    if (blocked) return blocked;
    await db.prepare(`DELETE FROM daily_problems WHERE id = ?`).bind(dpDelMatch[1]).run();
    await recordAuditLog(db, actor, { action: "daily_problem.delete", resourceType: "daily_problem", resourceId: dpDelMatch[1] });
    return json({ ok: true }, 200, request);
  }

  const dgDelMatch = path.match(/^\/v1\/admin\/daily-gem\/([A-Za-z0-9_-]+)$/);
  if (dgDelMatch && request.method === "DELETE") {
    const blocked = deny("daily:edit");
    if (blocked) return blocked;
    await db.prepare(`DELETE FROM daily_gems WHERE id = ?`).bind(dgDelMatch[1]).run();
    await recordAuditLog(db, actor, { action: "daily_gem.delete", resourceType: "daily_gem", resourceId: dgDelMatch[1] });
    return json({ ok: true }, 200, request);
  }

  if (path === "/v1/admin/interview-questions" && request.method === "POST") {
    const blocked = deny("daily:edit");
    if (blocked) return blocked;
    const body = await readBody(request);
    const question = String(body.question || "").trim();
    const answer = String(body.answer || "").trim();
    if (!question || !answer) return json({ error: "question and answer are required" }, 400, request);
    const id = "iq_" + crypto.randomUUID().slice(0, 10);
    await db.prepare(
      `INSERT INTO interview_questions (id, subject_code, difficulty, question, answer, tags, is_published, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(
      id,
      String(body.subjectCode || "CSE205").toUpperCase(),
      String(body.difficulty || "Medium"),
      question,
      answer,
      String(body.tags || ""),
      body.isPublished === false ? 0 : 1,
      actor.email || actor.userId
    ).run();
    await recordAuditLog(db, actor, { action: "interview_question.create", resourceType: "interview_question", resourceId: id, newValue: { question } });
    return json({ ok: true, id }, 201, request);
  }

  const iqMatch = path.match(/^\/v1\/admin\/interview-questions\/([A-Za-z0-9_-]+)$/);
  if (iqMatch) {
    const blocked = deny("daily:edit");
    if (blocked) return blocked;
    const id = iqMatch[1];
    if (request.method === "PATCH") {
      const ex = await db.prepare(`SELECT * FROM interview_questions WHERE id = ?`).bind(id).first().catch(() => null);
      if (!ex) return json({ error: "not_found" }, 404, request);
      const body = await readBody(request);
      await db.prepare(
        `UPDATE interview_questions SET subject_code = ?, difficulty = ?, question = ?, answer = ?, tags = ?, is_published = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id = ?`
      ).bind(
        String(body.subjectCode || ex.subject_code).toUpperCase(),
        String(body.difficulty || ex.difficulty),
        String(body.question || ex.question),
        String(body.answer || ex.answer),
        String(body.tags ?? ex.tags),
        body.isPublished === undefined ? ex.is_published : (body.isPublished ? 1 : 0),
        id
      ).run();
      await recordAuditLog(db, actor, { action: "interview_question.update", resourceType: "interview_question", resourceId: id });
      return json({ ok: true }, 200, request);
    }
    if (request.method === "DELETE") {
      await db.prepare(`DELETE FROM interview_questions WHERE id = ?`).bind(id).run();
      await recordAuditLog(db, actor, { action: "interview_question.delete", resourceType: "interview_question", resourceId: id });
      return json({ ok: true }, 200, request);
    }
  }

  // ==================================================================
  // 5. Prompt Vault Manager (list + edit additions)
  // ==================================================================
  if (path === "/v1/admin/prompts" && request.method === "GET") {
    const blocked = deny("command:view");
    if (blocked) return blocked;
    const rows = (await db.prepare(`SELECT * FROM prompt_templates ORDER BY is_featured DESC, created_at DESC LIMIT 200`).all().catch(() => ({ results: [] }))).results || [];
    return json({ prompts: rows }, 200, request);
  }

  const promptPatchMatch = path.match(/^\/v1\/admin\/prompts\/([A-Za-z0-9_-]+)$/);
  if (promptPatchMatch && request.method === "PATCH") {
    const blocked = deny("prompts:edit");
    if (blocked) return blocked;
    const id = promptPatchMatch[1];
    const ex = await db.prepare(`SELECT * FROM prompt_templates WHERE id = ?`).bind(id).first().catch(() => null);
    if (!ex) return json({ error: "prompt_not_found" }, 404, request);
    const body = await readBody(request);
    await db.prepare(
      `UPDATE prompt_templates SET category = ?, kind = ?, subject_code = ?, title = ?, description = ?, content = ?, tags = ?, is_featured = ? WHERE id = ?`
    ).bind(
      String(body.category ?? ex.category),
      ["prompt", "template", "chatgpt-code"].includes(body.kind) ? body.kind : ex.kind,
      String(body.subjectCode ?? ex.subject_code).toUpperCase(),
      String(body.title ?? ex.title).trim(),
      String(body.description ?? ex.description),
      String(body.content ?? ex.content),
      String(body.tags ?? ex.tags),
      body.isFeatured === undefined ? ex.is_featured : (body.isFeatured ? 1 : 0),
      id
    ).run();
    await recordAuditLog(db, actor, { action: "prompt.update", resourceType: "prompt_template", resourceId: id, newValue: { title: body.title ?? ex.title } });
    return json({ ok: true }, 200, request);
  }

  return null;
}
