import { profileHasPermission, createRevision, recordAuditLog } from "./admin-core.js";

const SUBJECT_META_DEFAULTS = {
  CSE205: { semId: "sem-3", semLabel: "Sem 3", tag: "DSA", color: "#2563eb", description: "Arrays, linked lists, stacks, queues, trees, heaps, hashing and graph algorithms." },
  CSE202: { semId: "sem-2", semLabel: "Sem 2", tag: "OOP C++", color: "#059669", description: "Classes, inheritance, polymorphism, templates, exceptions and STL in C++." },
  CSE310: { semId: "sem-3", semLabel: "Sem 3", tag: "Java", color: "#d97706", description: "Java OOP, interfaces, lambdas, collections, generics and stream I/O." },
  CSE326: { semId: "sem-2", semLabel: "Sem 2", tag: "Web Dev", color: "#0284c7", description: "HTML5, CSS3, responsive layouts, JavaScript DOM and web application deployment." },
  INT108: { semId: "sem-2", semLabel: "Sem 2", tag: "Python", color: "#16a34a", description: "Python syntax, control flow, data structures, OOP, files and functional programming." },
  INT306: { semId: "sem-3", semLabel: "Sem 3", tag: "DBMS", color: "#7c3aed", description: "Relational models, SQL queries, normalization, transactions and PL/SQL programming." },
  CSE101: { semId: "sem-1", semLabel: "Sem 1", tag: "C Basics", color: "#4f46e5", description: "Procedural programming in C: control flow, functions, pointers, arrays and structures." }
};

const DIFFICULTIES = new Set(["Beginner", "Intermediate", "Advanced"]);
const STATUSES = new Set(["published", "draft"]);

function safeJsonParse(raw, fallback) {
  if (!raw || typeof raw !== "string") return fallback;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

const p2SchemaDone = new WeakSet();

export async function ensurePhase2Schema(db) {
  if (!db || p2SchemaDone.has(db)) return;
  const statements = [
    `CREATE TABLE IF NOT EXISTS courses (
      id TEXT PRIMARY KEY,
      subject_code TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      semester_id TEXT NOT NULL DEFAULT 'sem-1',
      semester_label TEXT NOT NULL DEFAULT 'Sem 1',
      tag TEXT NOT NULL DEFAULT 'Core',
      color TEXT NOT NULL DEFAULT '#2563eb',
      display_order INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'published',
      is_archived INTEGER NOT NULL DEFAULT 0,
      metadata_json TEXT NOT NULL DEFAULT '{}',
      updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      updated_by TEXT
    )`,
    `CREATE INDEX IF NOT EXISTS idx_courses_order ON courses(is_archived, display_order)`,
    `CREATE TABLE IF NOT EXISTS course_units (
      id TEXT PRIMARY KEY,
      course_id TEXT NOT NULL,
      unit_index INTEGER NOT NULL,
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      display_order INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'published',
      updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    )`,
    `CREATE INDEX IF NOT EXISTS idx_course_units_course ON course_units(course_id, display_order)`,
    `CREATE TABLE IF NOT EXISTS course_topics (
      id TEXT PRIMARY KEY,
      course_id TEXT NOT NULL,
      unit_id TEXT NOT NULL,
      unit_index INTEGER NOT NULL,
      topic_index INTEGER NOT NULL,
      topic_key TEXT NOT NULL,
      title TEXT NOT NULL,
      difficulty TEXT NOT NULL DEFAULT 'Intermediate',
      prerequisites_json TEXT NOT NULL DEFAULT '[]',
      display_order INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'published',
      updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    )`,
    `CREATE UNIQUE INDEX IF NOT EXISTS idx_course_topics_unique_key ON course_topics(course_id, topic_key)`,
    `CREATE INDEX IF NOT EXISTS idx_course_topics_unit ON course_topics(unit_id, display_order)`,
    `CREATE TABLE IF NOT EXISTS topic_content (
      id TEXT PRIMARY KEY,
      topic_id TEXT,
      subject_code TEXT NOT NULL,
      topic_key TEXT NOT NULL,
      title TEXT NOT NULL DEFAULT '',
      draft_json TEXT,
      published_json TEXT,
      draft_status TEXT NOT NULL DEFAULT 'draft',
      published_at TEXT,
      updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      updated_by TEXT,
      UNIQUE(subject_code, topic_key)
    )`,
    `CREATE INDEX IF NOT EXISTS idx_topic_content_lookup ON topic_content(subject_code, topic_key)`
  ];
  if (typeof db.batch === "function") {
    await db.batch(statements.map((s) => db.prepare(s))).catch(async () => {
      for (const sql of statements) await db.prepare(sql).run().catch(() => {});
    });
  } else {
    for (const sql of statements) {
      await db.prepare(sql).run().catch(() => {});
    }
  }
  p2SchemaDone.add(db);
}

async function runBatched(db, stmts) {
  if (!stmts.length) return;
  const CHUNK = 80;
  for (let i = 0; i < stmts.length; i += CHUNK) {
    const slice = stmts.slice(i, i + CHUNK);
    if (typeof db.batch === "function") {
      await db.batch(slice);
    } else {
      for (const s of slice) await s.run();
    }
  }
}

export async function syncStaticCurriculumNonDestructive(db, staticCourses = []) {
  if (!db || !Array.isArray(staticCourses) || !staticCourses.length) {
    return { insertedCourses: 0, insertedUnits: 0, insertedTopics: 0 };
  }
  await ensurePhase2Schema(db);

  const countBefore = async () => {
    const [c, u, t] = await Promise.all([
      db.prepare(`SELECT COUNT(*) AS n FROM courses`).first().catch(() => ({ n: 0 })),
      db.prepare(`SELECT COUNT(*) AS n FROM course_units`).first().catch(() => ({ n: 0 })),
      db.prepare(`SELECT COUNT(*) AS n FROM course_topics`).first().catch(() => ({ n: 0 })),
    ]);
    return { c: Number(c?.n || 0), u: Number(u?.n || 0), t: Number(t?.n || 0) };
  };
  const before = await countBefore();

  const existingCoursesRes = await db.prepare(`SELECT id, subject_code FROM courses`).all().catch(() => ({ results: [] }));
  const existingCourseIdByCode = new Map((existingCoursesRes.results || []).map((r) => [r.subject_code, r.id]));
  const existingUnitsRes = await db.prepare(`SELECT id, course_id, unit_index FROM course_units`).all().catch(() => ({ results: [] }));
  const existingUnitIdByKey = new Map((existingUnitsRes.results || []).map((r) => [`${r.course_id}::${r.unit_index}`, r.id]));

  const courseStmts = [];
  const unitStmts = [];
  const topicStmts = [];

  for (let cIdx = 0; cIdx < staticCourses.length; cIdx++) {
    const c = staticCourses[cIdx];
    const code = String(c.subjectCode || "").toUpperCase().trim();
    if (!code) continue;
    const meta = SUBJECT_META_DEFAULTS[code] || {};
    const resolvedCourseId = existingCourseIdByCode.get(code) || `crs_${code.toLowerCase()}`;

    if (!existingCourseIdByCode.has(code)) {
      courseStmts.push(
        db.prepare(
          `INSERT OR IGNORE INTO courses (id, subject_code, title, description, semester_id, semester_label, tag, color, display_order, status, is_archived, updated_by)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'published', 0, 'system_seed')`
        ).bind(
          resolvedCourseId,
          code,
          String(c.displayName || code),
          String(meta.description || ""),
          String(meta.semId || "sem-1"),
          String(meta.semLabel || "Sem 1"),
          String(meta.tag || code),
          String(meta.color || "#2563eb"),
          cIdx
        )
      );
    }

    const units = Array.isArray(c.units) ? c.units : [];
    for (let uIdx = 0; uIdx < units.length; uIdx++) {
      const u = units[uIdx];
      const ui = Number.isInteger(u.unitIndex) ? u.unitIndex : uIdx;
      const activeUnitId = existingUnitIdByKey.get(`${resolvedCourseId}::${ui}`) || `unit_${code.toLowerCase()}_${ui}`;

      if (!existingUnitIdByKey.has(`${resolvedCourseId}::${ui}`)) {
        unitStmts.push(
          db.prepare(
            `INSERT OR IGNORE INTO course_units (id, course_id, unit_index, title, description, display_order, status)
             VALUES (?, ?, ?, ?, '', ?, 'published')`
          ).bind(activeUnitId, resolvedCourseId, ui, String(u.title || `Unit ${ui + 1}`), ui)
        );
      }

      const topics = Array.isArray(u.topics) ? u.topics : [];
      for (let tIdx = 0; tIdx < topics.length; tIdx++) {
        const topicTitle = String(topics[tIdx] || "").trim();
        if (!topicTitle) continue;
        const topicKey = `${ui}-${tIdx}`;
        const topicId = `top_${code.toLowerCase()}_${ui}_${tIdx}`;
        topicStmts.push(
          db.prepare(
            `INSERT OR IGNORE INTO course_topics
             (id, course_id, unit_id, unit_index, topic_index, topic_key, title, difficulty, prerequisites_json, display_order, status)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, '[]', ?, 'published')`
          ).bind(
            topicId,
            resolvedCourseId,
            activeUnitId,
            ui,
            tIdx,
            topicKey,
            topicTitle,
            ui >= 4 ? "Advanced" : ui >= 2 ? "Intermediate" : "Beginner",
            tIdx
          )
        );
      }
    }
  }

  await runBatched(db, courseStmts);
  await runBatched(db, unitStmts);
  await runBatched(db, topicStmts);

  const after = await countBefore();
  return {
    insertedCourses: Math.max(0, after.c - before.c),
    insertedUnits: Math.max(0, after.u - before.u),
    insertedTopics: Math.max(0, after.t - before.t)
  };
}

const p2SeedChecked = new WeakSet();

export async function ensureSeededIfNeeded(db, staticCourses) {
  await ensurePhase2Schema(db);
  if (p2SeedChecked.has(db)) return;
  const row = await db.prepare(
    `SELECT (SELECT COUNT(*) FROM courses) AS c, (SELECT COUNT(*) FROM course_topics) AS t`
  ).first().catch(() => ({ c: 0, t: 0 }));
  if (!row || Number(row.c) < (staticCourses?.length || 7) || Number(row.t) < 400) {
    await syncStaticCurriculumNonDestructive(db, staticCourses);
  }
  p2SeedChecked.add(db);
}

function buildStarterNoteDocument({ subjectCode, courseTitle, unitTitle, title, difficulty }) {
  const defaultLang = subjectCode === "CSE202" || subjectCode === "CSE205"
    ? "cpp"
    : subjectCode === "INT108"
      ? "python"
      : subjectCode === "CSE310"
        ? "java"
        : subjectCode === "INT306"
          ? "sql"
          : subjectCode === "CSE101"
            ? "c"
            : "javascript";
  return {
    title: title || "Topic Notes",
    subtitle: `${subjectCode} · ${unitTitle || "Unit"}`,
    introduction: `${title} is a core concept in ${courseTitle || subjectCode}. Use these structured study notes alongside the interactive visualizer and runnable examples.`,
    summary: `Key definitions, step-by-step trace logic, complexity bounds, and exam tips for ${title}.`,
    complexity: {
      timeBest: "O(1)",
      timeAvg: "O(n)",
      timeWorst: "O(n)",
      space: "O(1)",
      note: `Level: ${difficulty || "Intermediate"}`
    },
    advantages: ["Builds clear algorithmic structure", "Predictable edge-case behaviour"],
    disadvantages: ["Requires understanding of input constraints"],
    applications: [`Used across ${courseTitle || subjectCode} lab exercises and technical interviews`],
    relatedTopics: [],
    blocks: [
      { id: "blk_h1", type: "heading", level: 2, text: "Core Concept & Intuition" },
      { id: "blk_p1", type: "paragraph", text: `${title} establishes foundational problem-solving patterns you will reuse across assignments and exams.` },
      { id: "blk_list", type: "list", ordered: false, title: "Key Takeaways", items: ["Understand representation in memory", "Trace boundary conditions carefully", "Evaluate time and space trade-offs"] },
      { id: "blk_code", type: "code", language: defaultLang, title: "Reference Implementation", code: `// Reference implementation for ${title}\n` },
      { id: "blk_dry", type: "dry_run", title: "Step-by-Step Dry Run", steps: ["Step 1: Initialize variables/state", "Step 2: Process core iteration/condition", "Step 3: Verify final output"] },
      { id: "blk_tips", type: "exam_tips", title: "Exam Tips", items: ["State best/worst case complexity clearly.", "Walk through a small concrete input trace."] },
      { id: "blk_qs", type: "important_questions", title: "Important Questions", items: [{ marks: "5M", question: `Explain ${title} with a clean example.`, answer: "Define the concept, walk through a short code snippet, and summarize its time/space cost." }] }
    ]
  };
}

function validateNoteDocument(doc) {
  if (!doc || typeof doc !== "object") return "note document object is required";
  if (!String(doc.title || "").trim()) return "note title is required";
  if (!Array.isArray(doc.blocks)) return "note blocks array is required";
  return null;
}

async function rebuildCurriculumResponse(db, { includeDrafts = false, includeArchived = false, search = "", semester = "" } = {}) {
  const courseSql = `SELECT * FROM courses ${includeArchived ? "" : "WHERE is_archived = 0"} ORDER BY display_order ASC, subject_code ASC`;
  const coursesRes = await db.prepare(courseSql).all().catch(() => ({ results: [] }));
  let courseRows = coursesRes.results || [];
  if (!includeDrafts) courseRows = courseRows.filter((c) => c.status === "published");
  if (semester && semester !== "all") courseRows = courseRows.filter((c) => c.semester_id === semester);

  const unitsRes = await db.prepare(`SELECT * FROM course_units ORDER BY display_order ASC, unit_index ASC`).all().catch(() => ({ results: [] }));
  const topicsRes = await db.prepare(`SELECT * FROM course_topics ORDER BY display_order ASC, topic_index ASC`).all().catch(() => ({ results: [] }));
  const notesStatusRes = await db.prepare(`SELECT subject_code, topic_key, draft_status, published_at, updated_at FROM topic_content`).all().catch(() => ({ results: [] }));

  const notesMap = new Map();
  for (const nr of notesStatusRes.results || []) {
    notesMap.set(`${nr.subject_code}::${nr.topic_key}`, nr);
  }

  const unitsByCourse = new Map();
  for (const u of unitsRes.results || []) {
    if (!includeDrafts && u.status !== "published") continue;
    if (!unitsByCourse.has(u.course_id)) unitsByCourse.set(u.course_id, []);
    unitsByCourse.get(u.course_id).push(u);
  }

  const topicsByUnit = new Map();
  for (const t of topicsRes.results || []) {
    if (!includeDrafts && t.status !== "published") continue;
    if (!topicsByUnit.has(t.unit_id)) topicsByUnit.set(t.unit_id, []);
    topicsByUnit.get(t.unit_id).push(t);
  }

  const q = String(search || "").trim().toLowerCase();
  const formattedCourses = [];
  let totalTopics = 0;
  let totalUnits = 0;

  for (const c of courseRows) {
    const rawUnits = unitsByCourse.get(c.id) || [];
    const formattedUnits = [];
    let courseTopicCount = 0;

    for (const u of rawUnits) {
      const rawTopics = topicsByUnit.get(u.id) || [];
      const mappedTopics = rawTopics
        .map((t) => {
          const noteMeta = notesMap.get(`${c.subject_code}::${t.topic_key}`);
          return {
            id: t.id,
            unitId: u.id,
            unitIndex: Number(t.unit_index),
            topicIndex: Number(t.topic_index),
            topicKey: t.topic_key,
            title: t.title,
            difficulty: t.difficulty,
            prerequisites: safeJsonParse(t.prerequisites_json, []),
            displayOrder: Number(t.display_order),
            status: t.status,
            noteStatus: noteMeta?.published_at ? (noteMeta.draft_status === "modified" ? "published+draft" : "published") : noteMeta ? "draft" : "unedited",
            updatedAt: t.updated_at
          };
        })
        .filter((t) => !q || t.title.toLowerCase().includes(q) || c.subject_code.toLowerCase().includes(q) || u.title.toLowerCase().includes(q));

      if (q && mappedTopics.length === 0 && !u.title.toLowerCase().includes(q) && !c.title.toLowerCase().includes(q) && !c.subject_code.toLowerCase().includes(q)) {
        continue;
      }

      courseTopicCount += mappedTopics.length;
      formattedUnits.push({
        id: u.id,
        unitIndex: Number(u.unit_index),
        title: u.title,
        description: u.description || "",
        displayOrder: Number(u.display_order),
        status: u.status,
        topicCount: mappedTopics.length,
        topics: mappedTopics
      });
    }

    if (q && formattedUnits.length === 0 && !c.title.toLowerCase().includes(q) && !c.subject_code.toLowerCase().includes(q)) {
      continue;
    }

    totalUnits += formattedUnits.length;
    totalTopics += courseTopicCount;
    formattedCourses.push({
      id: c.id,
      subjectCode: c.subject_code,
      displayName: c.title,
      description: c.description || "",
      semesterId: c.semester_id,
      semesterLabel: c.semester_label,
      tag: c.tag,
      color: c.color,
      displayOrder: Number(c.display_order),
      status: c.status,
      isArchived: Number(c.is_archived || 0) === 1,
      unitCount: formattedUnits.length,
      topicCount: courseTopicCount,
      updatedAt: c.updated_at,
      units: formattedUnits
    });
  }

  return {
    totalCourses: formattedCourses.length,
    totalUnits,
    totalTopics,
    courses: formattedCourses
  };
}

export async function handlePublicPhase2(request, env, path, { json, staticCourses }) {
  const db = env?.DB;
  if (!db) return null;

  if (path === "/v1/cms/curriculum" && request.method === "GET") {
    await ensureSeededIfNeeded(db, staticCourses);
    const data = await rebuildCurriculumResponse(db, { includeDrafts: false, includeArchived: false });
    return json(data, 200, request);
  }

  const topicNoteMatch = path.match(/^\/v1\/topics\/([^/]+)\/([^/]+)\/content$/);
  if (topicNoteMatch && request.method === "GET") {
    await ensurePhase2Schema(db);
    const subjectCode = decodeURIComponent(topicNoteMatch[1]).toUpperCase();
    const topicKey = decodeURIComponent(topicNoteMatch[2]);
    const row = await db.prepare(
      `SELECT subject_code, topic_key, title, published_json, published_at
       FROM topic_content WHERE subject_code = ? AND topic_key = ? AND published_json IS NOT NULL`
    ).bind(subjectCode, topicKey).first().catch(() => null);
    if (!row) {
      return json({ subjectCode, topicKey, published: false, content: null }, 200, request);
    }
    return json({
      subjectCode: row.subject_code,
      topicKey: row.topic_key,
      title: row.title,
      published: true,
      publishedAt: row.published_at,
      content: safeJsonParse(row.published_json, null)
    }, 200, request);
  }

  return null;
}

export async function handleAdminPhase2(request, env, url, path, actor, helpers) {
  const { json, readBody, staticCourses } = helpers;
  const db = env?.DB;
  if (!db) return json({ error: "D1 database binding missing" }, 503, request);

  const deny = (perm) => {
    if (!actor?.isAdmin) return json({ error: "Admin authentication required" }, actor?.isSignedIn ? 403 : 401, request);
    if (perm && !profileHasPermission(actor, perm)) {
      return json({ error: "forbidden_permission", requiredPermission: perm, role: actor.roleKey }, 403, request);
    }
    return null;
  };

  // --- POST /v1/admin/curriculum/import ---
  if (path === "/v1/admin/curriculum/import" && request.method === "POST") {
    const blocked = deny("curriculum:edit");
    if (blocked) return blocked;
    const summary = await syncStaticCurriculumNonDestructive(db, staticCourses);
    await recordAuditLog(db, actor, {
      action: "curriculum.import_safe",
      resourceType: "curriculum",
      resourceId: "catalog",
      newValue: summary
    });
    return json({ ok: true, summary }, 200, request);
  }

  // --- GET /v1/admin/curriculum ---
  if (path === "/v1/admin/curriculum" && request.method === "GET") {
    const blocked = deny("command:view");
    if (blocked) return blocked;
    await ensureSeededIfNeeded(db, staticCourses);
    const search = url.searchParams.get("search") || "";
    const semester = url.searchParams.get("semester") || "all";
    const includeArchived = url.searchParams.get("includeArchived") === "1";
    const data = await rebuildCurriculumResponse(db, {
      includeDrafts: true,
      includeArchived,
      search,
      semester
    });
    return json(data, 200, request);
  }

  // --- POST /v1/admin/courses ---
  if (path === "/v1/admin/courses" && request.method === "POST") {
    const blocked = deny("curriculum:edit");
    if (blocked) return blocked;
    await ensureSeededIfNeeded(db, staticCourses);
    const body = await readBody(request);
    const code = String(body.subjectCode || "").toUpperCase().replace(/[^A-Z0-9_-]/g, "").slice(0, 20);
    const title = String(body.title || "").trim().slice(0, 140);
    if (!code || !title) return json({ error: "subjectCode and title are required" }, 400, request);

    const existing = await db.prepare(`SELECT id FROM courses WHERE subject_code = ?`).bind(code).first().catch(() => null);
    if (existing) return json({ error: `Course ${code} already exists` }, 409, request);

    const id = `crs_${code.toLowerCase()}_${Date.now().toString(36).slice(-4)}`;
    const maxOrder = await db.prepare(`SELECT COALESCE(MAX(display_order), -1) + 1 AS nextOrder FROM courses`).first().catch(() => ({ nextOrder: 0 }));
    const semId = String(body.semesterId || "sem-1").slice(0, 32);
    const semLabel = String(body.semesterLabel || semId.replace("sem-", "Sem ")).slice(0, 32);
    const tag = String(body.tag || code).trim().slice(0, 24);
    const color = /^#[0-9a-fA-F]{6}$/.test(String(body.color || "")) ? body.color : "#2563eb";
    const description = String(body.description || "").trim().slice(0, 600);
    const status = STATUSES.has(body.status) ? body.status : "published";

    await db.prepare(
      `INSERT INTO courses (id, subject_code, title, description, semester_id, semester_label, tag, color, display_order, status, is_archived, updated_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)`
    ).bind(id, code, title, description, semId, semLabel, tag, color, Number(maxOrder?.nextOrder || 0), status, actor.email || actor.userId).run();

    await db.prepare(
      `INSERT INTO course_units (id, course_id, unit_index, title, description, display_order, status)
       VALUES (?, ?, 0, 'Unit I · Introduction', '', 0, 'published')`
    ).bind(`unit_${code.toLowerCase()}_0`, id).run();

    await recordAuditLog(db, actor, {
      action: "course.create",
      resourceType: "course",
      resourceId: id,
      newValue: { code, title, semId, status }
    });
    return json({ ok: true, id, subjectCode: code }, 201, request);
  }

  // --- PATCH /v1/admin/courses/:id ---
  const coursePatchMatch = path.match(/^\/v1\/admin\/courses\/([^/]+)$/);
  if (coursePatchMatch && request.method === "PATCH") {
    const blocked = deny("curriculum:edit");
    if (blocked) return blocked;
    await ensurePhase2Schema(db);
    const courseId = decodeURIComponent(coursePatchMatch[1]);
    const existing = await db.prepare(`SELECT * FROM courses WHERE id = ? OR subject_code = ?`).bind(courseId, courseId.toUpperCase()).first().catch(() => null);
    if (!existing) return json({ error: "Course not found" }, 404, request);

    const body = await readBody(request);
    const title = body.title !== undefined ? String(body.title).trim().slice(0, 140) : existing.title;
    if (!title) return json({ error: "Course title cannot be empty" }, 400, request);
    const description = body.description !== undefined ? String(body.description).trim().slice(0, 600) : existing.description;
    const semesterId = body.semesterId !== undefined ? String(body.semesterId).slice(0, 32) : existing.semester_id;
    const semesterLabel = body.semesterLabel !== undefined ? String(body.semesterLabel).slice(0, 32) : existing.semester_label;
    const tag = body.tag !== undefined ? String(body.tag).trim().slice(0, 24) : existing.tag;
    const color = body.color !== undefined && /^#[0-9a-fA-F]{6}$/.test(String(body.color)) ? body.color : existing.color;
    const status = body.status !== undefined && STATUSES.has(body.status) ? body.status : existing.status;
    const isArchived = body.isArchived !== undefined ? (body.isArchived ? 1 : 0) : existing.is_archived;

    await db.prepare(
      `UPDATE courses SET title = ?, description = ?, semester_id = ?, semester_label = ?, tag = ?, color = ?, status = ?, is_archived = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now'), updated_by = ? WHERE id = ?`
    ).bind(title, description, semesterId, semesterLabel, tag, color, status, isArchived, actor.email || actor.userId, existing.id).run();

    await recordAuditLog(db, actor, {
      action: body.isArchived !== undefined ? (isArchived ? "course.archive" : "course.restore") : "course.update",
      resourceType: "course",
      resourceId: existing.id,
      previousValue: { title: existing.title, status: existing.status, isArchived: existing.is_archived },
      newValue: { title, status, isArchived, semesterId, tag }
    });
    return json({ ok: true }, 200, request);
  }

  // --- POST /v1/admin/courses/:id/duplicate ---
  const courseDupMatch = path.match(/^\/v1\/admin\/courses\/([^/]+)\/duplicate$/);
  if (courseDupMatch && request.method === "POST") {
    const blocked = deny("curriculum:edit");
    if (blocked) return blocked;
    const srcId = decodeURIComponent(courseDupMatch[1]);
    const src = await db.prepare(`SELECT * FROM courses WHERE id = ?`).bind(srcId).first().catch(() => null);
    if (!src) return json({ error: "Source course not found" }, 404, request);
    const body = await readBody(request);
    const newCode = String(body.newCode || `${src.subject_code}_COPY`).toUpperCase().replace(/[^A-Z0-9_-]/g, "").slice(0, 20);
    const exists = await db.prepare(`SELECT id FROM courses WHERE subject_code = ?`).bind(newCode).first().catch(() => null);
    if (exists) return json({ error: `Course code ${newCode} already exists` }, 409, request);

    const newCourseId = `crs_${newCode.toLowerCase()}_${Date.now().toString(36).slice(-4)}`;
    const maxOrder = await db.prepare(`SELECT COALESCE(MAX(display_order), -1) + 1 AS n FROM courses`).first().catch(() => ({ n: 99 }));
    await db.prepare(
      `INSERT INTO courses (id, subject_code, title, description, semester_id, semester_label, tag, color, display_order, status, is_archived, updated_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'draft', 0, ?)`
    ).bind(newCourseId, newCode, String(body.newTitle || `${src.title} (Copy)`), src.description, src.semester_id, src.semester_label, src.tag, src.color, Number(maxOrder?.n || 99), actor.email || actor.userId).run();

    const unitsRes = await db.prepare(`SELECT * FROM course_units WHERE course_id = ? ORDER BY display_order ASC`).bind(src.id).all();
    for (const u of unitsRes.results || []) {
      const newUnitId = `unit_${newCode.toLowerCase()}_${u.unit_index}_${Date.now().toString(36).slice(-3)}`;
      await db.prepare(
        `INSERT INTO course_units (id, course_id, unit_index, title, description, display_order, status)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      ).bind(newUnitId, newCourseId, u.unit_index, u.title, u.description || "", u.display_order, u.status).run();

      const topicsRes = await db.prepare(`SELECT * FROM course_topics WHERE unit_id = ? ORDER BY display_order ASC`).bind(u.id).all();
      for (const t of topicsRes.results || []) {
        const newTopicId = `top_${newCode.toLowerCase()}_${u.unit_index}_${t.topic_index}_${Date.now().toString(36).slice(-3)}`;
        await db.prepare(
          `INSERT INTO course_topics (id, course_id, unit_id, unit_index, topic_index, topic_key, title, difficulty, prerequisites_json, display_order, status)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        ).bind(newTopicId, newCourseId, newUnitId, t.unit_index, t.topic_index, t.topic_key, t.title, t.difficulty, t.prerequisites_json, t.display_order, t.status).run();
      }
    }

    await recordAuditLog(db, actor, {
      action: "course.duplicate",
      resourceType: "course",
      resourceId: newCourseId,
      previousValue: { sourceCourse: src.subject_code },
      newValue: { newCode }
    });
    return json({ ok: true, id: newCourseId, subjectCode: newCode }, 201, request);
  }

  // --- POST /v1/admin/units ---
  if (path === "/v1/admin/units" && request.method === "POST") {
    const blocked = deny("curriculum:edit");
    if (blocked) return blocked;
    const body = await readBody(request);
    const courseId = String(body.courseId || "").trim();
    const title = String(body.title || "").trim().slice(0, 160);
    if (!courseId || !title) return json({ error: "courseId and title are required" }, 400, request);
    const course = await db.prepare(`SELECT id, subject_code FROM courses WHERE id = ?`).bind(courseId).first().catch(() => null);
    if (!course) return json({ error: "Course not found" }, 404, request);

    const maxRow = await db.prepare(`SELECT COALESCE(MAX(unit_index), -1) + 1 AS nextIdx, COALESCE(MAX(display_order), -1) + 1 AS nextOrder FROM course_units WHERE course_id = ?`).bind(courseId).first().catch(() => ({ nextIdx: 0, nextOrder: 0 }));
    const unitIndex = Number(maxRow?.nextIdx || 0);
    const unitId = `unit_${course.subject_code.toLowerCase()}_${unitIndex}_${Date.now().toString(36).slice(-4)}`;
    await db.prepare(
      `INSERT INTO course_units (id, course_id, unit_index, title, description, display_order, status)
       VALUES (?, ?, ?, ?, ?, ?, 'published')`
    ).bind(unitId, courseId, unitIndex, title, String(body.description || "").slice(0, 400), Number(maxRow?.nextOrder || 0)).run();

    await recordAuditLog(db, actor, {
      action: "unit.create",
      resourceType: "course_unit",
      resourceId: unitId,
      newValue: { courseId, title, unitIndex }
    });
    return json({ ok: true, id: unitId, unitIndex }, 201, request);
  }

  // --- PATCH / DELETE /v1/admin/units/:id ---
  const unitMatch = path.match(/^\/v1\/admin\/units\/([^/]+)$/);
  if (unitMatch) {
    const blocked = deny("curriculum:edit");
    if (blocked) return blocked;
    const unitId = decodeURIComponent(unitMatch[1]);
    const existing = await db.prepare(`SELECT * FROM course_units WHERE id = ?`).bind(unitId).first().catch(() => null);
    if (!existing) return json({ error: "Unit not found" }, 404, request);

    if (request.method === "PATCH") {
      const body = await readBody(request);
      const title = body.title !== undefined ? String(body.title).trim().slice(0, 160) : existing.title;
      if (!title) return json({ error: "Unit title cannot be empty" }, 400, request);
      const description = body.description !== undefined ? String(body.description).trim().slice(0, 400) : existing.description;
      const status = body.status !== undefined && STATUSES.has(body.status) ? body.status : existing.status;
      await db.prepare(
        `UPDATE course_units SET title = ?, description = ?, status = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id = ?`
      ).bind(title, description, status, unitId).run();
      await recordAuditLog(db, actor, {
        action: "unit.update",
        resourceType: "course_unit",
        resourceId: unitId,
        previousValue: { title: existing.title, status: existing.status },
        newValue: { title, status }
      });
      return json({ ok: true }, 200, request);
    }

    if (request.method === "DELETE") {
      await db.prepare(`DELETE FROM course_topics WHERE unit_id = ?`).bind(unitId).run();
      await db.prepare(`DELETE FROM course_units WHERE id = ?`).bind(unitId).run();
      await recordAuditLog(db, actor, {
        action: "unit.delete",
        resourceType: "course_unit",
        resourceId: unitId,
        previousValue: { title: existing.title, courseId: existing.course_id }
      });
      return json({ ok: true }, 200, request);
    }
  }

  // --- POST /v1/admin/topics ---
  if (path === "/v1/admin/topics" && request.method === "POST") {
    const blocked = deny("curriculum:edit");
    if (blocked) return blocked;
    const body = await readBody(request);
    const unitId = String(body.unitId || "").trim();
    const title = String(body.title || "").trim().slice(0, 180);
    if (!unitId || !title) return json({ error: "unitId and title are required" }, 400, request);
    const unit = await db.prepare(`SELECT u.*, c.subject_code FROM course_units u JOIN courses c ON c.id = u.course_id WHERE u.id = ?`).bind(unitId).first().catch(() => null);
    if (!unit) return json({ error: "Unit not found" }, 404, request);

    const maxRow = await db.prepare(`SELECT COALESCE(MAX(topic_index), -1) + 1 AS nextIdx, COALESCE(MAX(display_order), -1) + 1 AS nextOrder FROM course_topics WHERE unit_id = ?`).bind(unitId).first().catch(() => ({ nextIdx: 0, nextOrder: 0 }));
    const topicIndex = Number(maxRow?.nextIdx || 0);
    const topicKey = `${unit.unit_index}-${topicIndex}`;
    const topicId = `top_${unit.subject_code.toLowerCase()}_${unit.unit_index}_${topicIndex}_${Date.now().toString(36).slice(-4)}`;
    const difficulty = DIFFICULTIES.has(body.difficulty) ? body.difficulty : "Intermediate";
    const status = STATUSES.has(body.status) ? body.status : "published";
    const prereqs = Array.isArray(body.prerequisites) ? body.prerequisites.slice(0, 10) : [];

    await db.prepare(
      `INSERT INTO course_topics (id, course_id, unit_id, unit_index, topic_index, topic_key, title, difficulty, prerequisites_json, display_order, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(topicId, unit.course_id, unitId, unit.unit_index, topicIndex, topicKey, title, difficulty, JSON.stringify(prereqs), Number(maxRow?.nextOrder || 0), status).run();

    await recordAuditLog(db, actor, {
      action: "topic.create",
      resourceType: "course_topic",
      resourceId: topicId,
      newValue: { unitId, title, difficulty, status, topicKey }
    });
    return json({ ok: true, id: topicId, topicKey }, 201, request);
  }

  // --- PATCH / DELETE /v1/admin/topics/:id ---
  const topicMatch = path.match(/^\/v1\/admin\/topics\/([^/]+)$/);
  if (topicMatch) {
    const blocked = deny("curriculum:edit");
    if (blocked) return blocked;
    const topicId = decodeURIComponent(topicMatch[1]);
    const existing = await db.prepare(`SELECT * FROM course_topics WHERE id = ?`).bind(topicId).first().catch(() => null);
    if (!existing) return json({ error: "Topic not found" }, 404, request);

    if (request.method === "PATCH") {
      const body = await readBody(request);
      const title = body.title !== undefined ? String(body.title).trim().slice(0, 180) : existing.title;
      if (!title) return json({ error: "Topic title cannot be empty" }, 400, request);
      const difficulty = body.difficulty !== undefined && DIFFICULTIES.has(body.difficulty) ? body.difficulty : existing.difficulty;
      const status = body.status !== undefined && STATUSES.has(body.status) ? body.status : existing.status;
      const prereqsJson = Array.isArray(body.prerequisites)
        ? JSON.stringify(body.prerequisites.slice(0, 10).map((x) => String(x)))
        : existing.prerequisites_json;

      await db.prepare(
        `UPDATE course_topics SET title = ?, difficulty = ?, prerequisites_json = ?, status = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id = ?`
      ).bind(title, difficulty, prereqsJson, status, topicId).run();

      await recordAuditLog(db, actor, {
        action: "topic.update",
        resourceType: "course_topic",
        resourceId: topicId,
        previousValue: { title: existing.title, difficulty: existing.difficulty, status: existing.status },
        newValue: { title, difficulty, status }
      });
      return json({ ok: true }, 200, request);
    }

    if (request.method === "DELETE") {
      await db.prepare(`DELETE FROM course_topics WHERE id = ?`).bind(topicId).run();
      await recordAuditLog(db, actor, {
        action: "topic.delete",
        resourceType: "course_topic",
        resourceId: topicId,
        previousValue: { title: existing.title, unitId: existing.unit_id }
      });
      return json({ ok: true }, 200, request);
    }
  }

  // --- POST /v1/admin/curriculum/reorder ---
  if (path === "/v1/admin/curriculum/reorder" && request.method === "POST") {
    const blocked = deny("curriculum:edit");
    if (blocked) return blocked;
    const body = await readBody(request);
    const kind = body.kind === "unit" ? "course_units" : body.kind === "topic" ? "course_topics" : null;
    const orderedIds = Array.isArray(body.orderedIds) ? body.orderedIds.map((x) => String(x)) : [];
    if (!kind || !orderedIds.length) return json({ error: "kind (unit|topic) and orderedIds are required" }, 400, request);

    for (let i = 0; i < orderedIds.length; i++) {
      await db.prepare(`UPDATE ${kind} SET display_order = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id = ?`).bind(i, orderedIds[i]).run();
    }
    await recordAuditLog(db, actor, {
      action: `curriculum.reorder_${body.kind}`,
      resourceType: body.kind,
      resourceId: String(body.parentId || "list"),
      newValue: { orderedIds }
    });
    return json({ ok: true }, 200, request);
  }

  // ==========================================================
  // Universal Notes & Content Studio Routes
  // ==========================================================

  // --- GET /v1/admin/notes/topics ---
  if (path === "/v1/admin/notes/topics" && request.method === "GET") {
    const blocked = deny("command:view");
    if (blocked) return blocked;
    await ensureSeededIfNeeded(db, staticCourses);
    const courseCode = (url.searchParams.get("course") || "").toUpperCase();
    const search = (url.searchParams.get("search") || "").trim().toLowerCase();
    const statusFilter = url.searchParams.get("status") || "all";
    const limit = Math.min(300, Math.max(10, Number(url.searchParams.get("limit") || 120)));
    const offset = Math.max(0, Number(url.searchParams.get("offset") || 0));

    let where = "WHERE c.is_archived = 0";
    const params = [];
    if (courseCode && courseCode !== "ALL") {
      where += " AND c.subject_code = ?";
      params.push(courseCode);
    }
    if (search) {
      where += " AND (LOWER(t.title) LIKE ? OR LOWER(u.title) LIKE ? OR LOWER(c.subject_code) LIKE ?)";
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }

    const sql = `
      SELECT t.id, t.topic_key, t.title, t.unit_index, t.topic_index, t.difficulty,
             u.title AS unit_title, c.subject_code, c.title AS course_title,
             tc.draft_status, tc.published_at, tc.updated_at AS note_updated_at
      FROM course_topics t
      JOIN course_units u ON u.id = t.unit_id
      JOIN courses c ON c.id = t.course_id
      LEFT JOIN topic_content tc ON tc.subject_code = c.subject_code AND tc.topic_key = t.topic_key
      ${where}
      ORDER BY c.display_order ASC, u.display_order ASC, t.display_order ASC
      LIMIT ? OFFSET ?
    `;
    const rows = (await db.prepare(sql).bind(...params, limit, offset).all().catch(() => ({ results: [] }))).results || [];
    const items = rows.map((r) => {
      const noteStatus = r.published_at ? (r.draft_status === "modified" ? "published+draft" : "published") : r.draft_status ? "draft" : "unedited";
      return {
        id: r.id,
        subjectCode: r.subject_code,
        courseTitle: r.course_title,
        unitIndex: r.unit_index,
        topicIndex: r.topic_index,
        unitTitle: r.unit_title,
        topicKey: r.topic_key,
        title: r.title,
        difficulty: r.difficulty,
        noteStatus,
        publishedAt: r.published_at || null,
        updatedAt: r.note_updated_at || null
      };
    }).filter((item) => statusFilter === "all" || item.noteStatus === statusFilter);

    return json({ items, count: items.length }, 200, request);
  }

  // --- /v1/admin/notes/:subjectCode/:topicKey (+ /draft, /publish, /unpublish, /restore) ---
  const notesMatch = path.match(/^\/v1\/admin\/notes\/([^/]+)\/([^/]+?)(?:\/(draft|publish|unpublish|restore))?$/);
  if (notesMatch) {
    const subjectCode = decodeURIComponent(notesMatch[1]).toUpperCase();
    const topicKey = decodeURIComponent(notesMatch[2]);
    const action = notesMatch[3] || "get";

    await ensureSeededIfNeeded(db, staticCourses);
    const topicRow = await db.prepare(
      `SELECT t.*, u.title AS unit_title, c.title AS course_title, c.subject_code
       FROM course_topics t
       JOIN course_units u ON u.id = t.unit_id
       JOIN courses c ON c.id = t.course_id
       WHERE c.subject_code = ? AND t.topic_key = ?`
    ).bind(subjectCode, topicKey).first().catch(() => null);

    if (action === "get" && request.method === "GET") {
      const blocked = deny("command:view");
      if (blocked) return blocked;
      const existing = await db.prepare(
        `SELECT * FROM topic_content WHERE subject_code = ? AND topic_key = ?`
      ).bind(subjectCode, topicKey).first().catch(() => null);

      const starter = buildStarterNoteDocument({
        subjectCode,
        courseTitle: topicRow?.course_title || subjectCode,
        unitTitle: topicRow?.unit_title || "",
        title: topicRow?.title || `Topic ${topicKey}`,
        difficulty: topicRow?.difficulty || "Intermediate"
      });

      const revisions = (await db.prepare(
        `SELECT id, version_num, status, author_email, summary, created_at FROM content_revisions
         WHERE resource_type = 'topic_content' AND resource_id = ?
         ORDER BY created_at DESC LIMIT 20`
      ).bind(`${subjectCode}::${topicKey}`).all().catch(() => ({ results: [] }))).results || [];

      return json({
        subjectCode,
        topicKey,
        topic: topicRow || { title: existing?.title || topicKey, unit_title: "", course_title: subjectCode },
        hasSavedRecord: !!existing,
        draftStatus: existing?.draft_status || "unedited",
        publishedAt: existing?.published_at || null,
        updatedAt: existing?.updated_at || null,
        draft: existing?.draft_json ? safeJsonParse(existing.draft_json, starter) : (existing?.published_json ? safeJsonParse(existing.published_json, starter) : starter),
        published: existing?.published_json ? safeJsonParse(existing.published_json, null) : null,
        revisions
      }, 200, request);
    }

    if (action === "draft" && request.method === "PUT") {
      const blocked = deny("notes:edit");
      if (blocked) return blocked;
      const body = await readBody(request);
      const doc = body.document;
      const err = validateNoteDocument(doc);
      if (err) return json({ error: err }, 400, request);

      const existing = await db.prepare(`SELECT * FROM topic_content WHERE subject_code = ? AND topic_key = ?`).bind(subjectCode, topicKey).first().catch(() => null);
      const docStr = JSON.stringify(doc);
      const nextStatus = existing?.published_json ? "modified" : "draft";
      const recordId = existing?.id || `tc_${subjectCode.toLowerCase()}_${topicKey.replace(/[^a-zA-Z0-9_-]/g, "_")}`;

      await db.prepare(
        `INSERT INTO topic_content (id, topic_id, subject_code, topic_key, title, draft_json, draft_status, updated_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(subject_code, topic_key) DO UPDATE SET
           title = excluded.title,
           draft_json = excluded.draft_json,
           draft_status = CASE WHEN topic_content.published_json IS NOT NULL THEN 'modified' ELSE 'draft' END,
           updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now'),
           updated_by = excluded.updated_by`
      ).bind(recordId, topicRow?.id || null, subjectCode, topicKey, String(doc.title).trim(), docStr, nextStatus, actor.email || actor.userId).run();

      if (!body.autosave) {
        await createRevision(db, actor, {
          resourceType: "topic_content",
          resourceId: `${subjectCode}::${topicKey}`,
          status: "draft",
          snapshot: doc,
          summary: String(body.summary || "Saved draft")
        });
        await recordAuditLog(db, actor, {
          action: "notes.save_draft",
          resourceType: "topic_content",
          resourceId: `${subjectCode}::${topicKey}`,
          status: "draft",
          newValue: { title: doc.title, blocksCount: doc.blocks.length }
        });
      }

      return json({ ok: true, draftStatus: nextStatus, savedAt: new Date().toISOString() }, 200, request);
    }

    if (action === "publish" && request.method === "POST") {
      const blocked = deny("notes:edit");
      if (blocked) return blocked;
      const body = await readBody(request);
      const existing = await db.prepare(`SELECT * FROM topic_content WHERE subject_code = ? AND topic_key = ?`).bind(subjectCode, topicKey).first().catch(() => null);
      const doc = body.document || safeJsonParse(existing?.draft_json, null);
      const err = validateNoteDocument(doc);
      if (err) return json({ error: err }, 400, request);

      const docStr = JSON.stringify(doc);
      const recordId = existing?.id || `tc_${subjectCode.toLowerCase()}_${topicKey.replace(/[^a-zA-Z0-9_-]/g, "_")}`;

      await db.prepare(
        `INSERT INTO topic_content (id, topic_id, subject_code, topic_key, title, draft_json, published_json, draft_status, published_at, updated_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'published', strftime('%Y-%m-%dT%H:%M:%fZ','now'), ?)
         ON CONFLICT(subject_code, topic_key) DO UPDATE SET
           title = excluded.title,
           draft_json = excluded.draft_json,
           published_json = excluded.published_json,
           draft_status = 'published',
           published_at = strftime('%Y-%m-%dT%H:%M:%fZ','now'),
           updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now'),
           updated_by = excluded.updated_by`
      ).bind(recordId, topicRow?.id || null, subjectCode, topicKey, String(doc.title).trim(), docStr, docStr, actor.email || actor.userId).run();

      const rev = await createRevision(db, actor, {
        resourceType: "topic_content",
        resourceId: `${subjectCode}::${topicKey}`,
        status: "published",
        snapshot: doc,
        summary: String(body.summary || `Published ${doc.title}`)
      });
      await recordAuditLog(db, actor, {
        action: "notes.publish",
        resourceType: "topic_content",
        resourceId: `${subjectCode}::${topicKey}`,
        newValue: { title: doc.title, revisionId: rev.id, versionNum: rev.versionNum }
      });

      return json({ ok: true, draftStatus: "published", revision: rev, publishedAt: rev.createdAt }, 200, request);
    }

    if (action === "unpublish" && request.method === "POST") {
      const blocked = deny("notes:edit");
      if (blocked) return blocked;
      const existing = await db.prepare(`SELECT * FROM topic_content WHERE subject_code = ? AND topic_key = ?`).bind(subjectCode, topicKey).first().catch(() => null);
      if (!existing) return json({ error: "Topic note record not found" }, 404, request);

      if (existing.published_json) {
        await createRevision(db, actor, {
          resourceType: "topic_content",
          resourceId: `${subjectCode}::${topicKey}`,
          status: "archived",
          snapshot: safeJsonParse(existing.published_json, {}),
          summary: "Snapshot prior to unpublish"
        });
      }

      await db.prepare(
        `UPDATE topic_content SET published_json = NULL, published_at = NULL, draft_status = 'draft', updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now'), updated_by = ? WHERE id = ?`
      ).bind(actor.email || actor.userId, existing.id).run();

      await recordAuditLog(db, actor, {
        action: "notes.unpublish",
        resourceType: "topic_content",
        resourceId: `${subjectCode}::${topicKey}`,
        status: "draft"
      });
      return json({ ok: true, draftStatus: "draft" }, 200, request);
    }

    if (action === "restore" && request.method === "POST") {
      const blocked = deny("revisions:restore");
      if (blocked) return blocked;
      const body = await readBody(request);
      const revId = String(body.revisionId || "").trim();
      const rev = await db.prepare(`SELECT * FROM content_revisions WHERE id = ? AND resource_type = 'topic_content' AND resource_id = ?`).bind(revId, `${subjectCode}::${topicKey}`).first().catch(() => null);
      if (!rev) return json({ error: "Revision not found for this topic" }, 404, request);

      const doc = safeJsonParse(rev.snapshot_json, null);
      if (!doc) return json({ error: "Invalid revision snapshot" }, 400, request);

      const existing = await db.prepare(`SELECT id, published_json FROM topic_content WHERE subject_code = ? AND topic_key = ?`).bind(subjectCode, topicKey).first().catch(() => null);
      const recordId = existing?.id || `tc_${subjectCode.toLowerCase()}_${topicKey.replace(/[^a-zA-Z0-9_-]/g, "_")}`;

      await db.prepare(
        `INSERT INTO topic_content (id, topic_id, subject_code, topic_key, title, draft_json, draft_status, updated_by)
         VALUES (?, ?, ?, ?, ?, ?, 'modified', ?)
         ON CONFLICT(subject_code, topic_key) DO UPDATE SET
           title = excluded.title,
           draft_json = excluded.draft_json,
           draft_status = CASE WHEN topic_content.published_json IS NOT NULL THEN 'modified' ELSE 'draft' END,
           updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now'),
           updated_by = excluded.updated_by`
      ).bind(recordId, topicRow?.id || null, subjectCode, topicKey, String(doc.title || topicKey), rev.snapshot_json, actor.email || actor.userId).run();

      await recordAuditLog(db, actor, {
        action: "notes.restore_revision",
        resourceType: "topic_content",
        resourceId: `${subjectCode}::${topicKey}`,
        newValue: { revisionId: revId, versionNum: rev.version_num }
      });

      return json({ ok: true, draft: doc, restoredRevision: revId }, 200, request);
    }
  }

  return null;
}
