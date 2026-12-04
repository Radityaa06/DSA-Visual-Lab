const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "access-control-allow-origin": "*",
    "access-control-allow-methods": "GET, OPTIONS",
    "access-control-allow-headers": "content-type"
  }
});

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: {
      "access-control-allow-origin": "*",
      "access-control-allow-methods": "GET, OPTIONS",
      "access-control-allow-headers": "content-type",
      "access-control-max-age": "86400"
    }});
    if (request.method !== "GET") return json({ error: "method_not_allowed" }, 405);

    try {
      if (url.pathname === "/health") {
        const row = await env.DB.prepare("SELECT COUNT(*) AS count FROM subjects").first();
        return json({ ok: true, service: "tracelab-course-api-test", database: "connected", subjectRecords: row?.count ?? 0 });
      }

      if (url.pathname === "/v1/subjects") {
        const { results } = await env.DB.prepare(
          "SELECT s.subject_code AS subjectCode, s.display_name AS displayName, v.version_number AS version " +
          "FROM subjects s JOIN subject_content_versions v ON v.version_id = s.published_version_id " +
          "WHERE s.is_published = 1 AND v.status = 'published' ORDER BY s.subject_code"
        ).all();
        return json({ subjects: results ?? [], count: results?.length ?? 0 });
      }

      const match = url.pathname.match(/^\/v1\/subjects\/([A-Za-z0-9_-]+)$/);
      if (match) {
        const row = await env.DB.prepare(
          "SELECT s.subject_code AS subjectCode, s.display_name AS displayName, v.version_number AS version, " +
          "v.content_json AS content, v.content_sha256 AS sha256, v.created_at AS publishedAt " +
          "FROM subjects s JOIN subject_content_versions v ON v.version_id = s.published_version_id " +
          "WHERE s.subject_code = ? AND s.is_published = 1 AND v.status = 'published'"
        ).bind(match[1].toUpperCase()).first();
        if (!row) return json({ error: "subject_not_found" }, 404);
        let content;
        try { content = JSON.parse(row.content); } catch { return json({ error: "stored_content_invalid" }, 500); }
        return json({ subjectCode: row.subjectCode, displayName: row.displayName, version: row.version, sha256: row.sha256, publishedAt: row.publishedAt, content });
      }

      return json({ error: "not_found" }, 404);
    } catch (error) {
      return json({ error: "internal_error", message: "Database request failed" }, 500);
    }
  }
};