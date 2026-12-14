import { profileHasPermission, createRevision, recordAuditLog } from "./admin-core.js";

const DEFAULT_DASHBOARD_SETTINGS = {
  mainHeading: "TraceLab Learning Workspace",
  welcomeMessage: "Pick up right where you left off across all Computer Science tracks.",
  heroBadge: "BRIGHT DAYLIGHT CS STUDIO · OPEN TO STUDENTS",
  heroDescription: "Master 7 core Computer Science courses through visual traces, timed exam mocks, live compilation + AI tutoring, and collaborative notes.",
  sectionOrder: ["hero", "spotlight", "tools", "courses", "focus", "roadmap"],
  cardVisibility: {
    progressCards: true,
    xpCards: true,
    streakCards: true,
    recentlyStudied: true,
    bookmarkedTopics: true,
    dailyProblem: true,
    dailyGem: true,
    announcements: true,
    focusClock: true,
    roadmap: true
  },
  featureFlags: {
    notes: true,
    exams: true,
    compiler: true,
    labs: true,
    daily: true,
    interview: true,
    vault: true
  },
  courseCard: {
    showProgress: true,
    showUnitCount: true,
    ctaLabel: "Open →"
  },
  navigation: {
    overviewLabel: "Overview",
    notesLabel: "Study Notes",
    examLabel: "Exam Center",
    compilerLabel: "Compiler + AI",
    dailyLabel: "Daily & Gems",
    interviewLabel: "Interview Prep",
    vaultLabel: "Prompt Vault",
    labsLabel: "Lab Practicals",
    navOrder: ["overview", "notes", "exams", "compiler", "daily", "interview", "vault"],
    mobileNav: {
      topicsLabel: "Topics",
      learnLabel: "Learn",
      labsLabel: "Labs",
      notesLabel: "Notes"
    }
  },
  learningExperience: {
    defaultSemester: "all",
    defaultCourse: "CSE205",
    defaultTopicTab: "Learn",
    enableCompletionToggle: true,
    enableBookmarks: true,
    enableCloudProgress: true,
    focusTimerPresets: [25, 45, 15],
    visualizerSpeeds: [0.5, 1, 1.5, 2],
    defaultVisualizerSpeed: 1
  }
};

const DEFAULT_DESIGN_SYSTEM = {
  primaryColor: "#2563eb",
  secondaryColor: "#4f46e5",
  accentColor: "#0d9488",
  backgroundColor: "#f8fafc",
  surfaceColor: "#ffffff",
  textColor: "#0f172a",
  mutedTextColor: "#475569",
  fontFamily: "Plus Jakarta Sans",
  displayFont: "Outfit",
  monoFont: "JetBrains Mono",
  baseFontSizePx: 15,
  spacingScale: "comfortable",
  borderRadiusPx: 14,
  shadowLevel: "soft",
  cardStyle: "elevated",
  buttonStyle: "pill",
  themeMode: "light",
  darkModeAccent: "#6366f1",
  responsive: {
    desktopMaxWidthPx: 1360,
    tabletBreakpointPx: 1024,
    mobileBreakpointPx: 640
  }
};

const DEFAULT_CMS_PAGES = [
  {
    id: "pg_home",
    slug: "home-dashboard",
    title: "Main Education Dashboard",
    description: "Student workspace home overview with hero, quick spotlight search, exam center deck, and semester courses.",
    sections: [
      {
        id: "sec_home_hero",
        sectionKey: "hero-banner",
        sectionType: "hero",
        title: "Hero Workspace Header",
        props: {
          heading: "TraceLab Spatial CS Studio",
          subheading: "BRIGHT DAYLIGHT CS STUDIO · OPEN TO STUDENTS",
          body: "Master Computer Science algorithms, OOP, Python, Java, Web Dev, and DBMS through interactive visualizers, live compiler + AI tutor, and timed mock exams.",
          ctaLabel: "Continue Learning →",
          ctaHref: "#resume",
          secondaryLabel: "Visual Simulator",
          secondaryHref: "#visualize",
          background: "linear-gradient(135deg, #eff6ff 0%, #f8fafc 100%)",
          cards: [
            { title: "Visual Algorithm Traces", desc: "Step-by-step memory & complexity state inspection.", icon: "⚡", href: "#visualize" },
            { title: "Exam & Practice Arena", desc: "Timed quizzes, negative marking support & scorecards.", icon: "✓", href: "#exam" }
          ],
          layout: { desktopCols: 2, tabletCols: 2, mobileCols: 1, showDesktop: true, showTablet: true, showMobile: true }
        }
      },
      {
        id: "sec_home_callout",
        sectionKey: "exam-readiness-strip",
        sectionType: "banner",
        title: "Exam Readiness Notice",
        props: {
          heading: "Upcoming Assessment Track Ready",
          subheading: "EXAM CENTER · UNITS 1–6 MOCKS",
          body: "Review key data structures, SQL queries, and polymorphism dry runs using curated practice sets.",
          ctaLabel: "Launch Exam Center →",
          ctaHref: "#exam",
          background: "#ffffff",
          cards: [],
          layout: { desktopCols: 1, tabletCols: 1, mobileCols: 1, showDesktop: true, showTablet: true, showMobile: true }
        }
      }
    ]
  },
  {
    id: "pg_browse",
    slug: "browse-semesters",
    title: "Browse by Semester & Syllabus",
    description: "First-visit course selector page displaying semesters, courses, and unit lessons.",
    sections: [
      {
        id: "sec_browse_hero",
        sectionKey: "browse-header",
        sectionType: "hero",
        title: "Semester & Curriculum Header",
        props: {
          heading: "Explore courses by semester",
          subheading: "FULL LPU CS CURRICULUM",
          body: "Choose your active semester or jump straight into any syllabus unit and topic lesson.",
          ctaLabel: "Open Main Dashboard →",
          ctaHref: "index.html?home=1",
          background: "#ffffff",
          cards: [],
          layout: { desktopCols: 1, tabletCols: 1, mobileCols: 1, showDesktop: true, showTablet: true, showMobile: true }
        }
      }
    ]
  }
];

function safeParse(raw, fallback) {
  if (!raw || typeof raw !== "string") return fallback;
  try { return JSON.parse(raw); } catch { return fallback; }
}

function hexToRgb(hex) {
  const m = String(hex || "").trim().match(/^#([0-9a-f]{6})$/i);
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function relLuminance([r, g, b]) {
  const ch = [r, g, b].map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
}

export function contrastRatio(hexA, hexB) {
  const rgbA = hexToRgb(hexA);
  const rgbB = hexToRgb(hexB);
  if (!rgbA || !rgbB) return 0;
  const l1 = relLuminance(rgbA);
  const l2 = relLuminance(rgbB);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

export function validateDesignTokens(tokens) {
  if (!tokens || typeof tokens !== "object") return "design system payload required";
  const colorFields = ["primaryColor", "secondaryColor", "accentColor", "backgroundColor", "surfaceColor", "textColor"];
  for (const k of colorFields) {
    if (tokens[k] && !/^#[0-9a-f]{6}$/i.test(String(tokens[k]))) {
      return `Invalid hex color for ${k}`;
    }
  }
  const textOnBg = contrastRatio(tokens.textColor || "#0f172a", tokens.backgroundColor || "#f8fafc");
  const textOnSurface = contrastRatio(tokens.textColor || "#0f172a", tokens.surfaceColor || "#ffffff");
  if (textOnBg < 4.5) {
    return `Unreadable contrast between textColor and backgroundColor (${textOnBg.toFixed(2)}:1; minimum WCAG AA is 4.5:1)`;
  }
  if (textOnSurface < 4.5) {
    return `Unreadable contrast between textColor and surfaceColor (${textOnSurface.toFixed(2)}:1; minimum WCAG AA is 4.5:1)`;
  }
  const fontSize = Number(tokens.baseFontSizePx || 15);
  if (fontSize < 12 || fontSize > 22) return "baseFontSizePx must be between 12 and 22";
  const radius = Number(tokens.borderRadiusPx ?? 14);
  if (radius < 0 || radius > 32) return "borderRadiusPx must be between 0 and 32";
  return null;
}

const p3SchemaDone = new WeakSet();

export async function ensurePhase3Schema(db) {
  if (!db || p3SchemaDone.has(db)) return;
  const stmts = [
    `CREATE TABLE IF NOT EXISTS cms_pages (
      id TEXT PRIMARY KEY,
      slug TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      draft_json TEXT NOT NULL DEFAULT '{}',
      published_json TEXT,
      status TEXT NOT NULL DEFAULT 'published',
      published_at TEXT,
      updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      updated_by TEXT
    )`,
    `CREATE TABLE IF NOT EXISTS cms_sections (
      id TEXT PRIMARY KEY,
      page_slug TEXT NOT NULL,
      section_key TEXT NOT NULL,
      section_type TEXT NOT NULL DEFAULT 'banner',
      title TEXT NOT NULL DEFAULT '',
      draft_json TEXT NOT NULL DEFAULT '{}',
      published_json TEXT,
      display_order INTEGER NOT NULL DEFAULT 0,
      is_visible INTEGER NOT NULL DEFAULT 1,
      status TEXT NOT NULL DEFAULT 'published',
      updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      updated_by TEXT
    )`,
    `CREATE INDEX IF NOT EXISTS idx_cms_sections_page ON cms_sections(page_slug, display_order)`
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
  p3SchemaDone.add(db);
}

async function seedCmsPagesIfEmpty(db) {
  await ensurePhase3Schema(db);
  const cRow = await db.prepare(`SELECT COUNT(*) AS c FROM cms_pages`).first().catch(() => ({ c: 0 }));
  if (Number(cRow?.c || 0) > 0) return;

  for (const pg of DEFAULT_CMS_PAGES) {
    const pageDoc = { title: pg.title, description: pg.description };
    await db.prepare(
      `INSERT OR IGNORE INTO cms_pages (id, slug, title, description, draft_json, published_json, status, published_at, updated_by)
       VALUES (?, ?, ?, ?, ?, ?, 'published', strftime('%Y-%m-%dT%H:%M:%fZ','now'), 'system_seed')`
    ).bind(pg.id, pg.slug, pg.title, pg.description, JSON.stringify(pageDoc), JSON.stringify(pageDoc)).run();

    for (let i = 0; i < pg.sections.length; i++) {
      const sec = pg.sections[i];
      await db.prepare(
        `INSERT OR IGNORE INTO cms_sections (id, page_slug, section_key, section_type, title, draft_json, published_json, display_order, is_visible, status, updated_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, 'published', 'system_seed')`
      ).bind(sec.id, pg.slug, sec.sectionKey, sec.sectionType, sec.title, JSON.stringify(sec.props), JSON.stringify(sec.props), i).run();
    }
  }
}

async function readSettingPair(db, key, fallback) {
  const draftRow = await db.prepare(`SELECT value_json, updated_at FROM platform_settings WHERE key = ?`).bind(`${key}_draft`).first().catch(() => null);
  const pubRow = await db.prepare(`SELECT value_json, updated_at FROM platform_settings WHERE key = ?`).bind(key).first().catch(() => null);
  const published = pubRow?.value_json ? { ...fallback, ...safeParse(pubRow.value_json, {}) } : fallback;
  const draft = draftRow?.value_json ? { ...fallback, ...safeParse(draftRow.value_json, {}) } : published;
  return {
    draft,
    published,
    hasUnpublishedChanges: !!draftRow && JSON.stringify(draft) !== JSON.stringify(published),
    updatedAt: draftRow?.updated_at || pubRow?.updated_at || null
  };
}

export async function handlePublicPhase3(request, env, path, { json }) {
  const db = env?.DB;
  if (!db) return null;

  if (path === "/v1/cms/pages" && request.method === "GET") {
    await seedCmsPagesIfEmpty(db);
    const pagesRes = await db.prepare(`SELECT slug, title, description, published_json, published_at FROM cms_pages WHERE status = 'published' AND published_json IS NOT NULL`).all().catch(() => ({ results: [] }));
    const secRes = await db.prepare(`SELECT id, page_slug, section_key, section_type, title, published_json, display_order FROM cms_sections WHERE is_visible = 1 AND status = 'published' AND published_json IS NOT NULL ORDER BY display_order ASC`).all().catch(() => ({ results: [] }));
    const dash = await readSettingPair(db, "dashboard_settings", DEFAULT_DASHBOARD_SETTINGS);
    const design = await readSettingPair(db, "design_system", DEFAULT_DESIGN_SYSTEM);

    const sectionsByPage = {};
    for (const s of secRes.results || []) {
      if (!sectionsByPage[s.page_slug]) sectionsByPage[s.page_slug] = [];
      sectionsByPage[s.page_slug].push({
        id: s.id,
        sectionKey: s.section_key,
        sectionType: s.section_type,
        title: s.title,
        displayOrder: Number(s.display_order),
        props: safeParse(s.published_json, {})
      });
    }

    const pages = (pagesRes.results || []).map((p) => ({
      slug: p.slug,
      title: p.title,
      description: p.description,
      meta: safeParse(p.published_json, {}),
      publishedAt: p.published_at,
      sections: sectionsByPage[p.slug] || []
    }));

    return json({
      pages,
      dashboardSettings: dash.published,
      designSystem: design.published
    }, 200, request);
  }

  return null;
}

export async function handleAdminPhase3(request, env, _url, path, actor, { json, readBody }) {
  const db = env?.DB;
  if (!db) return json({ error: "D1 database binding missing" }, 503, request);

  const deny = (perm) => {
    if (!actor?.isAdmin) return json({ error: "Admin authentication required" }, actor?.isSignedIn ? 403 : 401, request);
    if (perm && !profileHasPermission(actor, perm)) {
      return json({ error: "forbidden_permission", requiredPermission: perm, role: actor.roleKey }, 403, request);
    }
    return null;
  };

  // --- GET / POST /v1/admin/pages ---
  if (path === "/v1/admin/pages") {
    if (request.method === "GET") {
      const blocked = deny("command:view");
      if (blocked) return blocked;
      await seedCmsPagesIfEmpty(db);
      const rows = (await db.prepare(`SELECT id, slug, title, description, status, published_at, updated_at FROM cms_pages ORDER BY title ASC`).all().catch(() => ({ results: [] }))).results || [];
      return json({ pages: rows }, 200, request);
    }
    if (request.method === "POST") {
      const blocked = deny("pages:edit");
      if (blocked) return blocked;
      await seedCmsPagesIfEmpty(db);
      const body = await readBody(request);
      const slug = String(body.slug || "").toLowerCase().replace(/[^a-z0-9-]/g, "-").replace(/^-+|-+$/g, "").slice(0, 48);
      const title = String(body.title || "").trim().slice(0, 120);
      if (!slug || !title) return json({ error: "slug and title are required" }, 400, request);
      const ex = await db.prepare(`SELECT id FROM cms_pages WHERE slug = ?`).bind(slug).first().catch(() => null);
      if (ex) return json({ error: `Page slug '${slug}' already exists` }, 409, request);
      const id = `pg_${slug}_${Date.now().toString(36).slice(-4)}`;
      const meta = { title, description: String(body.description || "").slice(0, 400) };
      await db.prepare(
        `INSERT INTO cms_pages (id, slug, title, description, draft_json, status, updated_by) VALUES (?, ?, ?, ?, ?, 'draft', ?)`
      ).bind(id, slug, title, meta.description, JSON.stringify(meta), actor.email || actor.userId).run();
      await recordAuditLog(db, actor, { action: "page.create", resourceType: "cms_page", resourceId: slug, status: "draft", newValue: meta });
      return json({ ok: true, id, slug }, 201, request);
    }
  }

  // --- /v1/admin/pages/:slug (get, draft, publish, reorder, sections) ---
  const secItemMatch = path.match(/^\/v1\/admin\/pages\/([^/]+)\/sections\/([^/]+?)(?:\/(duplicate))?$/);
  if (secItemMatch) {
    const blocked = deny("pages:edit");
    if (blocked) return blocked;
    await seedCmsPagesIfEmpty(db);
    const slug = decodeURIComponent(secItemMatch[1]);
    const secId = decodeURIComponent(secItemMatch[2]);
    const action = secItemMatch[3] || "item";
    const sec = await db.prepare(`SELECT * FROM cms_sections WHERE id = ? AND page_slug = ?`).bind(secId, slug).first().catch(() => null);
    if (!sec) return json({ error: "Section not found" }, 404, request);

    if (action === "duplicate" && request.method === "POST") {
      const maxO = await db.prepare(`SELECT COALESCE(MAX(display_order), -1) + 1 AS n FROM cms_sections WHERE page_slug = ?`).bind(slug).first().catch(() => ({ n: 0 }));
      const newId = `sec_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
      await db.prepare(
        `INSERT INTO cms_sections (id, page_slug, section_key, section_type, title, draft_json, display_order, is_visible, status, updated_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'draft', ?)`
      ).bind(newId, slug, `${sec.section_key}-copy`, sec.section_type, `${sec.title} (Copy)`, sec.draft_json, Number(maxO?.n || 0), sec.is_visible, actor.email || actor.userId).run();
      await recordAuditLog(db, actor, { action: "page.section_duplicate", resourceType: "cms_section", resourceId: newId, status: "draft" });
      return json({ ok: true, id: newId }, 201, request);
    }

    if (request.method === "PATCH") {
      const body = await readBody(request);
      const title = body.title !== undefined ? String(body.title).trim().slice(0, 140) : sec.title;
      const sectionType = body.sectionType !== undefined ? String(body.sectionType).slice(0, 40) : sec.section_type;
      const isVisible = body.isVisible !== undefined ? (body.isVisible ? 1 : 0) : sec.is_visible;
      const draftProps = body.props && typeof body.props === "object" ? body.props : safeParse(sec.draft_json, {});
      await db.prepare(
        `UPDATE cms_sections SET title = ?, section_type = ?, is_visible = ?, draft_json = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now'), updated_by = ? WHERE id = ?`
      ).bind(title, sectionType, isVisible, JSON.stringify(draftProps), actor.email || actor.userId, secId).run();
      await recordAuditLog(db, actor, { action: "page.section_update", resourceType: "cms_section", resourceId: secId, status: "draft", newValue: { title, isVisible } });
      return json({ ok: true }, 200, request);
    }

    if (request.method === "DELETE") {
      await db.prepare(`DELETE FROM cms_sections WHERE id = ?`).bind(secId).run();
      await recordAuditLog(db, actor, { action: "page.section_delete", resourceType: "cms_section", resourceId: secId, previousValue: { title: sec.title } });
      return json({ ok: true }, 200, request);
    }
  }

  const pageActionMatch = path.match(/^\/v1\/admin\/pages\/([^/]+?)(?:\/(draft|publish|reorder|sections))?$/);
  if (pageActionMatch) {
    const slug = decodeURIComponent(pageActionMatch[1]);
    const action = pageActionMatch[2] || "get";
    await seedCmsPagesIfEmpty(db);
    const pageRow = await db.prepare(`SELECT * FROM cms_pages WHERE slug = ?`).bind(slug).first().catch(() => null);
    if (!pageRow) return json({ error: "Page not found" }, 404, request);

    if (action === "get" && request.method === "GET") {
      const blocked = deny("command:view");
      if (blocked) return blocked;
      const secRes = (await db.prepare(`SELECT * FROM cms_sections WHERE page_slug = ? ORDER BY display_order ASC`).bind(slug).all().catch(() => ({ results: [] }))).results || [];
      const revs = (await db.prepare(`SELECT id, version_num, status, author_email, summary, created_at FROM content_revisions WHERE resource_type = 'cms_page' AND resource_id = ? ORDER BY created_at DESC LIMIT 15`).bind(slug).all().catch(() => ({ results: [] }))).results || [];
      return json({
        page: {
          id: pageRow.id,
          slug: pageRow.slug,
          title: pageRow.title,
          description: pageRow.description,
          status: pageRow.status,
          publishedAt: pageRow.published_at,
          updatedAt: pageRow.updated_at,
          draftMeta: safeParse(pageRow.draft_json, {}),
          publishedMeta: safeParse(pageRow.published_json, null)
        },
        sections: secRes.map((s) => ({
          id: s.id,
          sectionKey: s.section_key,
          sectionType: s.section_type,
          title: s.title,
          displayOrder: Number(s.display_order),
          isVisible: Number(s.is_visible) === 1,
          status: s.status,
          props: safeParse(s.draft_json, {}),
          publishedProps: safeParse(s.published_json, null)
        })),
        revisions: revs
      }, 200, request);
    }

    if (action === "sections" && request.method === "POST") {
      const blocked = deny("pages:edit");
      if (blocked) return blocked;
      const body = await readBody(request);
      const secType = String(body.sectionType || "banner").slice(0, 40);
      const title = String(body.title || "New Section").trim().slice(0, 140);
      const maxO = await db.prepare(`SELECT COALESCE(MAX(display_order), -1) + 1 AS n FROM cms_sections WHERE page_slug = ?`).bind(slug).first().catch(() => ({ n: 0 }));
      const secId = `sec_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
      const props = body.props && typeof body.props === "object" ? body.props : {
        heading: title,
        subheading: "CUSTOM SECTION",
        body: "Edit this section's copy, CTA, background, and cards from the properties panel.",
        ctaLabel: "Explore →",
        ctaHref: "#",
        background: "#ffffff",
        cards: [],
        layout: { desktopCols: 2, tabletCols: 2, mobileCols: 1, showDesktop: true, showTablet: true, showMobile: true }
      };
      await db.prepare(
        `INSERT INTO cms_sections (id, page_slug, section_key, section_type, title, draft_json, display_order, is_visible, status, updated_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, 1, 'draft', ?)`
      ).bind(secId, slug, `${secType}-${Date.now().toString(36).slice(-3)}`, secType, title, JSON.stringify(props), Number(maxO?.n || 0), actor.email || actor.userId).run();
      await recordAuditLog(db, actor, { action: "page.section_add", resourceType: "cms_section", resourceId: secId, status: "draft", newValue: { slug, title } });
      return json({ ok: true, id: secId }, 201, request);
    }

    if (action === "reorder" && request.method === "POST") {
      const blocked = deny("pages:edit");
      if (blocked) return blocked;
      const body = await readBody(request);
      const orderedIds = Array.isArray(body.orderedIds) ? body.orderedIds.map((x) => String(x)) : [];
      for (let i = 0; i < orderedIds.length; i++) {
        await db.prepare(`UPDATE cms_sections SET display_order = ? WHERE id = ? AND page_slug = ?`).bind(i, orderedIds[i], slug).run();
      }
      await recordAuditLog(db, actor, { action: "page.reorder_sections", resourceType: "cms_page", resourceId: slug, status: "draft", newValue: { orderedIds } });
      return json({ ok: true }, 200, request);
    }

    if (action === "draft" && request.method === "PUT") {
      const blocked = deny("pages:edit");
      if (blocked) return blocked;
      const body = await readBody(request);
      const title = String(body.title || pageRow.title).trim().slice(0, 140);
      const description = String(body.description ?? pageRow.description).slice(0, 400);
      const draftJson = JSON.stringify({ title, description, ...(body.meta || {}) });
      await db.prepare(`UPDATE cms_pages SET title = ?, description = ?, draft_json = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now'), updated_by = ? WHERE slug = ?`).bind(title, description, draftJson, actor.email || actor.userId, slug).run();
      await recordAuditLog(db, actor, { action: "page.save_draft", resourceType: "cms_page", resourceId: slug, status: "draft" });
      return json({ ok: true }, 200, request);
    }

    if (action === "publish" && request.method === "POST") {
      const blocked = deny("pages:edit");
      if (blocked) return blocked;
      const body = await readBody(request);
      const now = new Date().toISOString();
      await db.prepare(
        `UPDATE cms_pages SET published_json = draft_json, status = 'published', published_at = ?, updated_at = ?, updated_by = ? WHERE slug = ?`
      ).bind(now, now, actor.email || actor.userId, slug).run();
      await db.prepare(
        `UPDATE cms_sections SET published_json = draft_json, status = 'published', updated_at = ?, updated_by = ? WHERE page_slug = ?`
      ).bind(now, actor.email || actor.userId, slug).run();

      const secRes = (await db.prepare(`SELECT id, section_key, section_type, title, published_json, display_order, is_visible FROM cms_sections WHERE page_slug = ? ORDER BY display_order ASC`).bind(slug).all().catch(() => ({ results: [] }))).results || [];
      const snap = {
        meta: safeParse(pageRow.draft_json, {}),
        sections: secRes.map((s) => ({ id: s.id, sectionKey: s.section_key, sectionType: s.section_type, title: s.title, isVisible: s.is_visible, props: safeParse(s.published_json, {}) }))
      };
      const rev = await createRevision(db, actor, {
        resourceType: "cms_page",
        resourceId: slug,
        status: "published",
        snapshot: snap,
        summary: String(body.summary || `Published ${pageRow.title}`)
      });
      await recordAuditLog(db, actor, { action: "page.publish", resourceType: "cms_page", resourceId: slug, newValue: { revisionId: rev.id, sectionsCount: secRes.length } });
      return json({ ok: true, revision: rev, publishedAt: now }, 200, request);
    }
  }

  // --- Dashboard Settings ---
  if (path.startsWith("/v1/admin/dashboard-settings")) {
    if (request.method === "GET") {
      const blocked = deny("command:view");
      if (blocked) return blocked;
      return json(await readSettingPair(db, "dashboard_settings", DEFAULT_DASHBOARD_SETTINGS), 200, request);
    }
    if (path.endsWith("/draft") && request.method === "PUT") {
      const blocked = deny("dashboard:edit");
      if (blocked) return blocked;
      const body = await readBody(request);
      const next = { ...DEFAULT_DASHBOARD_SETTINGS, ...(body.settings || {}) };
      await db.prepare(
        `INSERT INTO platform_settings (key, value_json, updated_at) VALUES ('dashboard_settings_draft', ?, strftime('%Y-%m-%dT%H:%M:%fZ','now'))
         ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at`
      ).bind(JSON.stringify(next)).run();
      await recordAuditLog(db, actor, { action: "dashboard_settings.save_draft", resourceType: "platform_setting", resourceId: "dashboard_settings", status: "draft" });
      return json({ ok: true, draft: next }, 200, request);
    }
    if (path.endsWith("/publish") && request.method === "POST") {
      const blocked = deny("dashboard:edit");
      if (blocked) return blocked;
      const body = await readBody(request);
      const current = await readSettingPair(db, "dashboard_settings", DEFAULT_DASHBOARD_SETTINGS);
      const next = body.settings ? { ...DEFAULT_DASHBOARD_SETTINGS, ...body.settings } : current.draft;
      const str = JSON.stringify(next);
      for (const k of ["dashboard_settings", "dashboard_settings_draft"]) {
        await db.prepare(
          `INSERT INTO platform_settings (key, value_json, updated_at) VALUES (?, ?, strftime('%Y-%m-%dT%H:%M:%fZ','now'))
           ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at`
        ).bind(k, str).run();
      }
      // Also mirror hero overrides cleanly into website_config for backward compatibility
      const wcRow = await db.prepare(`SELECT value_json FROM platform_settings WHERE key = 'website_config'`).first().catch(() => null);
      const wc = safeParse(wcRow?.value_json, {});
      wc.heroBadge = next.heroBadge;
      wc.heroTitle = next.mainHeading;
      wc.heroSubtitle = next.heroDescription;
      await db.prepare(
        `INSERT INTO platform_settings (key, value_json, updated_at) VALUES ('website_config', ?, strftime('%Y-%m-%dT%H:%M:%fZ','now'))
         ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at`
      ).bind(JSON.stringify(wc)).run();

      const rev = await createRevision(db, actor, {
        resourceType: "platform_setting",
        resourceId: "dashboard_settings",
        status: "published",
        snapshot: next,
        summary: "Published dashboard configuration"
      });
      await recordAuditLog(db, actor, { action: "dashboard_settings.publish", resourceType: "platform_setting", resourceId: "dashboard_settings", newValue: { revisionId: rev.id } });
      return json({ ok: true, published: next, revision: rev }, 200, request);
    }
  }

  // --- Design System Manager ---
  if (path.startsWith("/v1/admin/design-system")) {
    if (request.method === "GET") {
      const blocked = deny("command:view");
      if (blocked) return blocked;
      const pair = await readSettingPair(db, "design_system", DEFAULT_DESIGN_SYSTEM);
      return json({
        ...pair,
        contrastCheck: {
          textOnBg: Number(contrastRatio(pair.draft.textColor, pair.draft.backgroundColor).toFixed(2)),
          textOnSurface: Number(contrastRatio(pair.draft.textColor, pair.draft.surfaceColor).toFixed(2))
        }
      }, 200, request);
    }
    if (path.endsWith("/draft") && request.method === "PUT") {
      const blocked = deny("design:edit");
      if (blocked) return blocked;
      const body = await readBody(request);
      const next = { ...DEFAULT_DESIGN_SYSTEM, ...(body.tokens || {}) };
      const err = validateDesignTokens(next);
      if (err) return json({ error: err }, 400, request);
      await db.prepare(
        `INSERT INTO platform_settings (key, value_json, updated_at) VALUES ('design_system_draft', ?, strftime('%Y-%m-%dT%H:%M:%fZ','now'))
         ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at`
      ).bind(JSON.stringify(next)).run();
      await recordAuditLog(db, actor, { action: "design_system.save_draft", resourceType: "platform_setting", resourceId: "design_system", status: "draft" });
      return json({ ok: true, draft: next }, 200, request);
    }
    if (path.endsWith("/publish") && request.method === "POST") {
      const blocked = deny("design:edit");
      if (blocked) return blocked;
      const body = await readBody(request);
      const current = await readSettingPair(db, "design_system", DEFAULT_DESIGN_SYSTEM);
      const next = body.tokens ? { ...DEFAULT_DESIGN_SYSTEM, ...body.tokens } : current.draft;
      const err = validateDesignTokens(next);
      if (err) return json({ error: err }, 400, request);
      const str = JSON.stringify(next);
      for (const k of ["design_system", "design_system_draft"]) {
        await db.prepare(
          `INSERT INTO platform_settings (key, value_json, updated_at) VALUES (?, ?, strftime('%Y-%m-%dT%H:%M:%fZ','now'))
           ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at`
        ).bind(k, str).run();
      }
      const rev = await createRevision(db, actor, {
        resourceType: "platform_setting",
        resourceId: "design_system",
        status: "published",
        snapshot: next,
        summary: "Published design system tokens"
      });
      await recordAuditLog(db, actor, { action: "design_system.publish", resourceType: "platform_setting", resourceId: "design_system", newValue: { primary: next.primaryColor, font: next.fontFamily, revisionId: rev.id } });
      return json({ ok: true, published: next, revision: rev }, 200, request);
    }
  }

  return null;
}
