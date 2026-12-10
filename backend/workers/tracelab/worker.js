import catalogData from "../../data/courses.json";

const SUPABASE_URL = "https://lwzujhuudtdjhccqgtik.supabase.co";
const SUPABASE_KEY = "sb_publishable_lweMy-MyUON0v-Yo36lZ3A_1vWFXYdy";
const courses = Array.isArray(catalogData.courses) ? catalogData.courses : [];
const byCode = new Map(courses.map((course) => [course.subjectCode.toUpperCase(), course]));
const topics = courses.flatMap((course) => course.units.flatMap((unit) =>
  unit.topics.map((topicName, topicIndex) => ({
    subjectCode: course.subjectCode,
    displayName: course.displayName,
    unitIndex: unit.unitIndex,
    unitTitle: unit.title,
    topicIndex,
    topicName,
  }))
));

function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), { status, headers: {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "x-content-type-options": "nosniff",
    "referrer-policy": "strict-origin-when-cross-origin",
    ...headers,
  }});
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

async function readBody(request) {
  const text = await request.text();
  if (text.length > 256 * 1024) throw new Error("payload_too_large");
  try { return text ? JSON.parse(text) : {}; } catch { throw new Error("invalid_json"); }
}

async function handleApi(request, env, url) {
  const path = url.pathname.replace(/^\/api/, "") || "/";
  if (request.method === "GET" && (path === "/health" || path === "/api/health")) {
    return json({ ok: true, service: "tracelab-cloudflare", subjects: courses.length, topics: topics.length, database: "d1" });
  }
  if (request.method === "GET" && path === "/v1/subjects") {
    const subjects = courses.map((course) => ({
      subjectCode: course.subjectCode, displayName: course.displayName,
      unitCount: course.unitCount, topicCount: course.topicCount,
    }));
    return json({ subjects, count: subjects.length });
  }
  const subjectMatch = path.match(/^\/v1\/subjects\/([A-Za-z0-9_-]+)$/);
  if (request.method === "GET" && subjectMatch) {
    const subject = byCode.get(subjectMatch[1].toUpperCase());
    return subject ? json(subject) : json({ error: "subject_not_found" }, 404);
  }
  if (request.method === "GET" && path === "/v1/search") {
    const query = (url.searchParams.get("q") || "").trim().toLowerCase();
    const limit = Math.min(50, Math.max(1, Number(url.searchParams.get("limit")) || 20));
    if (!query) return json({ query: "", results: [], count: 0 });
    const results = topics.filter((item) =>
      item.topicName.toLowerCase().includes(query) ||
      item.subjectCode.toLowerCase().includes(query) ||
      item.unitTitle.toLowerCase().includes(query)
    ).slice(0, limit);
    return json({ query, results, count: results.length });
  }
  if (path === "/v1/state") {
    const user = await identity(request);
    if (!user) return json({ error: "authentication_required" }, 401);
    if (request.method === "GET") {
      const row = await env.DB.prepare("SELECT state_json, updated_at FROM user_state WHERE user_id = ?")
        .bind(user.id).first();
      let state = { theme: "light", progress: {}, bookmarks: [], lastTopic: null, updatedAt: null };
      if (row?.state_json) {
        try { state = { ...state, ...JSON.parse(row.state_json), updatedAt: row.updated_at }; } catch {}
      }
      return json({ state });
    }
    if (request.method === "PUT" || request.method === "POST") {
      try {
        const payload = await readBody(request);
        const previous = await env.DB.prepare("SELECT state_json FROM user_state WHERE user_id = ?").bind(user.id).first();
        let oldState = {};
        try { oldState = previous?.state_json ? JSON.parse(previous.state_json) : {}; } catch {}
        const next = {
          theme: payload.theme === "dark" ? "dark" : payload.theme === "light" ? "light" : (oldState.theme || "light"),
          progress: payload.progress && typeof payload.progress === "object" && !Array.isArray(payload.progress)
            ? { ...(oldState.progress || {}), ...payload.progress } : (oldState.progress || {}),
          bookmarks: Array.isArray(payload.bookmarks) ? payload.bookmarks.slice(0, 100) : (oldState.bookmarks || []),
          lastTopic: payload.lastTopic !== undefined ? payload.lastTopic : (oldState.lastTopic ?? null),
        };
        const now = new Date().toISOString();
        await env.DB.prepare("INSERT INTO user_state (user_id, state_json, updated_at) VALUES (?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET state_json = excluded.state_json, updated_at = excluded.updated_at")
          .bind(user.id, JSON.stringify(next), now).run();
        return json({ ok: true, state: { ...next, updatedAt: now } });
      } catch (error) {
        return json({ error: error.message === "payload_too_large" ? "payload_too_large" : "bad_request" }, 400);
      }
    }
    return json({ error: "method_not_allowed" }, 405);
  }
  return json({ error: "not_found" }, 404);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/") || url.pathname === "/health" || url.pathname.startsWith("/v1/")) {
      if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: {
        "access-control-allow-origin": url.origin,
        "access-control-allow-methods": "GET, PUT, POST, OPTIONS",
        "access-control-allow-headers": "content-type, authorization",
        "access-control-max-age": "86400",
        "vary": "Origin",
      }});
      return handleApi(request, env, url);
    }
    return env.ASSETS.fetch(request);
  },
};
