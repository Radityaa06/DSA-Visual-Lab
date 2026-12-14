import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { apiV2Failure, apiV2Success } from "./api/v2-contract.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, "data");
const COURSES_FILE = path.join(DATA_DIR, "courses.json");
const STATE_FILE = path.join(DATA_DIR, "user-state.json");
const FRONTEND_DIR = path.resolve(__dirname, "..", "frontend");

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
};

function loadCatalog(coursesPath = COURSES_FILE) {
  const raw = JSON.parse(fs.readFileSync(coursesPath, "utf8"));
  const courses = Array.isArray(raw.courses) ? raw.courses : [];
  const byCode = new Map(courses.map((c) => [c.subjectCode.toUpperCase(), c]));
  const topicIndex = [];
  for (const c of courses) {
    for (const u of c.units) {
      u.topics.forEach((name, topicIndexInUnit) => {
        topicIndex.push({
          subjectCode: c.subjectCode,
          displayName: c.displayName,
          unitIndex: u.unitIndex,
          unitTitle: u.title,
          topicIndex: topicIndexInUnit,
          topicName: name,
        });
      });
    }
  }
  return { raw, courses, byCode, topicIndex };
}

function formatCourseDetailsV2(course) {
  const units = (course.units || []).map((unit, unitIndex) => {
    const index = Number.isInteger(unit.unitIndex) ? unit.unitIndex : unitIndex;
    const topics = (unit.topics || []).map((title, topicIndex) => ({
      topicKey: `${index}-${topicIndex}`,
      topicIndex,
      title: String(title),
      difficulty: null,
    }));
    return {
      unitIndex: index,
      title: String(unit.title || `Unit ${index + 1}`),
      description: "",
      topicCount: topics.length,
      topics,
    };
  });
  return {
    subjectCode: course.subjectCode,
    displayName: course.displayName,
    description: "",
    unitCount: units.length,
    topicCount: units.reduce((sum, unit) => sum + unit.topicCount, 0),
    units,
  };
}

function readStateStore(stateFile) {
  try {
    if (!fs.existsSync(stateFile)) return {};
    return JSON.parse(fs.readFileSync(stateFile, "utf8")) || {};
  } catch {
    return {};
  }
}

function writeStateStore(stateFile, store) {
  fs.mkdirSync(path.dirname(stateFile), { recursive: true });
  const tmp = `${stateFile}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(store, null, 2) + "\n", "utf8");
  fs.renameSync(tmp, stateFile);
}

function sanitizeClientId(raw) {
  const clean = String(raw || "default").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64);
  return clean || "default";
}

function sendJson(res, data, status = 200) {
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "x-content-type-options": "nosniff",
    "referrer-policy": "no-referrer",
    "access-control-allow-origin": "*",
    "access-control-allow-methods": "GET, POST, PUT, DELETE, OPTIONS",
    "access-control-allow-headers": "content-type",
  });
  res.end(JSON.stringify(data));
}

function readJsonBody(req, maxBytes = 256 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > maxBytes) {
        reject(new Error("payload_too_large"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      if (!chunks.length) return resolve({});
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString("utf8")));
      } catch {
        reject(new Error("invalid_json"));
      }
    });
    req.on("error", reject);
  });
}

function serveStaticFile(res, frontendRoot, pathname) {
  const cleanPath = pathname === "/" ? "/index.html" : pathname;
  const decoded = decodeURIComponent(cleanPath);
  const resolved = path.resolve(frontendRoot, "." + decoded);
  if (!resolved.startsWith(frontendRoot + path.sep) && resolved !== frontendRoot) {
    return sendJson(res, { error: "forbidden" }, 403);
  }
  let target = resolved;
  if (fs.existsSync(target) && fs.statSync(target).isDirectory()) {
    target = path.join(target, "index.html");
  }
  if (!fs.existsSync(target) || !fs.statSync(target).isFile()) {
    return sendJson(res, { error: "not_found" }, 404);
  }
  const ext = path.extname(target).toLowerCase();
  res.writeHead(200, {
    "content-type": MIME_TYPES[ext] || "application/octet-stream",
    "x-content-type-options": "nosniff",
  });
  fs.createReadStream(target).pipe(res);
}

export function createBackendApp(options = {}) {
  const coursesPath = options.coursesPath || COURSES_FILE;
  const stateFile = options.stateFile || STATE_FILE;
  const frontendRoot = options.frontendDir || FRONTEND_DIR;
  const serveFrontend = Boolean(options.serveFrontend);
  const catalog = loadCatalog(coursesPath);

  return async function handleRequest(req, res) {
    const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
    const pathname = url.pathname;

    if (req.method === "OPTIONS") {
      res.writeHead(204, {
        "access-control-allow-origin": "*",
        "access-control-allow-methods": "GET, POST, PUT, DELETE, OPTIONS",
        "access-control-allow-headers": "content-type",
        "access-control-max-age": "86400",
      });
      res.end();
      return;
    }

    // Health check (both /health and /api/health)
    if (req.method === "GET" && (pathname === "/health" || pathname === "/api/health")) {
      return sendJson(res, {
        ok: true,
        service: "tracelab-backend",
        subjects: catalog.courses.length,
        topics: catalog.topicIndex.length,
        timestamp: new Date().toISOString(),
      });
    }

    const v2CoursePath = pathname.match(/^\/api\/v2\/courses(?:\/([A-Za-z0-9_-]+))?$/);
    if (v2CoursePath) {
      if (req.method !== "GET") {
        return sendJson(res, apiV2Failure("method_not_allowed", "This route only supports GET."), 405);
      }

      if (!v2CoursePath[1]) {
        const subjects = catalog.courses.map((course) => {
          const details = formatCourseDetailsV2(course);
          return {
            subjectCode: details.subjectCode,
            displayName: details.displayName,
            description: details.description,
            unitCount: details.unitCount,
            topicCount: details.topicCount,
          };
        });
        return sendJson(res, apiV2Success(subjects));
      }

      const course = catalog.byCode.get(v2CoursePath[1].toUpperCase());
      if (!course) {
        return sendJson(
          res,
          apiV2Failure("course_not_found", "The requested course was not found."),
          404,
        );
      }
      return sendJson(res, apiV2Success(formatCourseDetailsV2(course)));
    }

    // List all subjects
    if (req.method === "GET" && (pathname === "/v1/subjects" || pathname === "/api/v1/subjects")) {
      const subjects = catalog.courses.map((c) => ({
        subjectCode: c.subjectCode,
        displayName: c.displayName,
        unitCount: c.unitCount,
        topicCount: c.topicCount,
      }));
      return sendJson(res, { subjects, count: subjects.length });
    }

    // Get specific subject syllabus
    const subjMatch = pathname.match(/^\/(?:api\/)?v1\/subjects\/([A-Za-z0-9_-]+)$/);
    if (req.method === "GET" && subjMatch) {
      const subject = catalog.byCode.get(subjMatch[1].toUpperCase());
      if (!subject) return sendJson(res, { error: "subject_not_found" }, 404);
      return sendJson(res, subject);
    }

    // Cross-course topic search
    if (req.method === "GET" && pathname === "/api/v1/search") {
      const q = (url.searchParams.get("q") || "").trim().toLowerCase();
      const limit = Math.min(50, Math.max(1, Number(url.searchParams.get("limit")) || 20));
      if (!q) return sendJson(res, { query: "", results: [], count: 0 });
      const matches = catalog.topicIndex
        .filter(
          (item) =>
            item.topicName.toLowerCase().includes(q) ||
            item.subjectCode.toLowerCase().includes(q) ||
            item.unitTitle.toLowerCase().includes(q)
        )
        .slice(0, limit);
      return sendJson(res, { query: q, results: matches, count: matches.length });
    }

    // Persist/fetch user study state (progress, bookmarks, lastTopic, theme)
    if (pathname === "/api/v1/state") {
      const clientId = sanitizeClientId(url.searchParams.get("clientId"));
      if (req.method === "GET") {
        const store = readStateStore(stateFile);
        const entry = store[clientId] || { theme: "light", progress: {}, bookmarks: [], lastTopic: null, updatedAt: null };
        return sendJson(res, { clientId, state: entry });
      }
      if (req.method === "PUT" || req.method === "POST") {
        try {
          const payload = await readJsonBody(req);
          const store = readStateStore(stateFile);
          const prev = store[clientId] || { theme: "light", progress: {}, bookmarks: [], lastTopic: null };
          const next = {
            theme: payload.theme === "dark" ? "dark" : payload.theme === "light" ? "light" : prev.theme,
            progress: payload.progress && typeof payload.progress === "object" ? { ...prev.progress, ...payload.progress } : prev.progress,
            bookmarks: Array.isArray(payload.bookmarks) ? payload.bookmarks.slice(0, 30) : prev.bookmarks,
            lastTopic: payload.lastTopic !== undefined ? payload.lastTopic : prev.lastTopic,
            updatedAt: new Date().toISOString(),
          };
          store[clientId] = next;
          writeStateStore(stateFile, store);
          return sendJson(res, { ok: true, clientId, state: next });
        } catch (err) {
          return sendJson(res, { error: err.message || "bad_request" }, 400);
        }
      }
      return sendJson(res, { error: "method_not_allowed" }, 405);
    }

    // Wandbox code execution proxy
    if (pathname === "/api/v1/compile" && req.method === "POST") {
      try {
        const body = await readJsonBody(req);
        if (!body.compiler || typeof body.code !== "string") {
          return sendJson(res, { error: "missing_compiler_or_code" }, 400);
        }
        const upstream = await fetch("https://wandbox.org/api/compile.json", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            compiler: String(body.compiler),
            code: body.code,
            stdin: typeof body.stdin === "string" ? body.stdin : "",
          }),
          signal: AbortSignal.timeout(15000),
        });
        const result = await upstream.json();
        return sendJson(res, result, upstream.status);
      } catch (err) {
        return sendJson(res, { error: "compile_upstream_failed", message: err.message }, 502);
      }
    }

    if (serveFrontend && req.method === "GET" && !pathname.startsWith("/api/") && !pathname.startsWith("/v1/")) {
      return serveStaticFile(res, frontendRoot, pathname);
    }

    return sendJson(res, { error: "not_found" }, 404);
  };
}

export function createBackendServer(options = {}) {
  return http.createServer(createBackendApp(options));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT) || 4000;
  const host = process.env.HOST || "127.0.0.1";
  const serveFrontend = process.env.SERVE_FRONTEND === "1" || process.argv.includes("--serve-frontend");
  const server = createBackendServer({ serveFrontend });
  server.listen(port, host, () => {
    console.log(`TraceLab Backend listening on http://${host}:${port}${serveFrontend ? " (serving frontend + /api/v1)" : " (/api/v1)"}`);
  });
}
