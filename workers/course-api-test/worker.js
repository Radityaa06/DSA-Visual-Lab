const ADMIN_EMAIL = "jyothiradithya6675@gmail.com";
const ACCESS_ISSUER = "https://orange-term-fe90.cloudflareaccess.com";
const ACCESS_AUD = "7ece9615c2c766e47b73d5559ef411b036b8e296ae4c1419b7f7b774fc245cf0";
const JWKS_URL = ACCESS_ISSUER + "/cdn-cgi/access/certs";
const encoder = new TextEncoder();

function json(data, status = 200, cors = false) {
  const headers = {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "x-content-type-options": "nosniff",
    "referrer-policy": "no-referrer"
  };
  if (cors) {
    headers["access-control-allow-origin"] = "*";
    headers["access-control-allow-methods"] = "GET, OPTIONS";
    headers["access-control-allow-headers"] = "content-type";
  }
  return new Response(JSON.stringify(data), { status, headers });
}

function decodeBase64Url(value) {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized + "=".repeat((4 - normalized.length % 4) % 4);
  const binary = atob(padded);
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

function decodeJsonPart(value) {
  return JSON.parse(new TextDecoder().decode(decodeBase64Url(value)));
}

async function verifyAccessIdentity(request) {
  const token = request.headers.get("cf-access-jwt-assertion");
  if (!token) throw new Error("missing_access_token");

  const parts = token.split(".");
  if (parts.length !== 3) throw new Error("malformed_access_token");

  const header = decodeJsonPart(parts[0]);
  const claims = decodeJsonPart(parts[1]);
  if (header.alg !== "RS256" || typeof header.kid !== "string") {
    throw new Error("unsupported_access_token");
  }

  const now = Math.floor(Date.now() / 1000);
  if (claims.iss !== ACCESS_ISSUER) throw new Error("invalid_issuer");
  const audiences = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
  if (!audiences.includes(ACCESS_AUD)) throw new Error("invalid_audience");
  if (!Number.isFinite(claims.exp) || claims.exp <= now - 60) throw new Error("expired_access_token");
  if (claims.nbf !== undefined && (!Number.isFinite(claims.nbf) || claims.nbf > now + 60)) {
    throw new Error("token_not_yet_valid");
  }
  if (claims.iat !== undefined && (!Number.isFinite(claims.iat) || claims.iat > now + 60)) {
    throw new Error("invalid_issued_at");
  }

  const jwksResponse = await fetch(JWKS_URL, { headers: { accept: "application/json" }, cf: { cacheTtl: 300, cacheEverything: true } });
  if (!jwksResponse.ok) throw new Error("access_keys_unavailable");
  const jwks = await jwksResponse.json();
  const jwk = Array.isArray(jwks.keys) ? jwks.keys.find((key) => key.kid === header.kid && key.alg === "RS256" && key.use === "sig") : null;
  if (!jwk) throw new Error("access_signing_key_not_found");

  const publicKey = await crypto.subtle.importKey(
    "jwk",
    jwk,
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["verify"]
  );
  const signingInput = encoder.encode(parts[0] + "." + parts[1]);
  const signature = decodeBase64Url(parts[2]);
  const valid = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", publicKey, signature, signingInput);
  if (!valid) throw new Error("invalid_access_signature");

  const email = typeof claims.email === "string" ? claims.email.toLowerCase() : "";
  if (email !== ADMIN_EMAIL) throw new Error("admin_not_allowed");
  return { email, subject: claims.sub ?? null, expiresAt: claims.exp };
}

async function handleAdmin(request, env, url) {
  let identity;
  try {
    identity = await verifyAccessIdentity(request);
  } catch {
    return json({ error: "access_denied" }, 403);
  }

  if (request.method !== "GET") return json({ error: "method_not_allowed" }, 405);

  if (url.pathname === "/admin/whoami") {
    return json({ authenticated: true, identity: { email: identity.email, expiresAt: identity.expiresAt } });
  }

  if (url.pathname === "/admin/subjects") {
    const { results } = await env.DB.prepare(
      "SELECT s.subject_code AS subjectCode, s.display_name AS displayName, s.is_published AS isPublished, " +
      "s.published_version_id AS publishedVersionId, " +
      "(SELECT COUNT(*) FROM subject_content_versions v WHERE v.subject_code = s.subject_code) AS versionCount, " +
      "(SELECT MAX(v.version_number) FROM subject_content_versions v WHERE v.subject_code = s.subject_code) AS latestVersion " +
      "FROM subjects s ORDER BY s.subject_code"
    ).all();
    return json({ subjects: results ?? [], count: results?.length ?? 0 });
  }

  const match = url.pathname.match(/^\/admin\/subjects\/([A-Za-z0-9_-]+)$/);
  if (match) {
    const row = await env.DB.prepare(
      "SELECT s.subject_code AS subjectCode, s.display_name AS displayName, s.is_published AS isPublished, " +
      "v.version_id AS versionId, v.version_number AS version, v.status, v.content_json AS content, " +
      "v.content_sha256 AS sha256, v.source_commit AS sourceCommit, v.created_at AS createdAt " +
      "FROM subjects s LEFT JOIN subject_content_versions v ON v.subject_code = s.subject_code " +
      "WHERE s.subject_code = ? ORDER BY v.version_number DESC"
    ).bind(match[1].toUpperCase()).all();
    if (!row.results?.length) return json({ error: "subject_not_found" }, 404);
    return json({
      subjectCode: row.results[0].subjectCode,
      displayName: row.results[0].displayName,
      isPublished: Boolean(row.results[0].isPublished),
      versions: row.results.map((item) => {
        let content = null;
        if (item.content) {
          try { content = JSON.parse(item.content); } catch { content = { error: "stored_content_invalid" }; }
        }
        return {
          versionId: item.versionId,
          version: item.version,
          status: item.status,
          sha256: item.sha256,
          sourceCommit: item.sourceCommit,
          createdAt: item.createdAt,
          content
        };
      })
    });
  }

  return json({ error: "not_found" }, 404);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/admin" || url.pathname.startsWith("/admin/")) {
      return handleAdmin(request, env, url);
    }

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: {
        "access-control-allow-origin": "*",
        "access-control-allow-methods": "GET, OPTIONS",
        "access-control-allow-headers": "content-type",
        "access-control-max-age": "86400"
      }});
    }
    if (request.method !== "GET") return json({ error: "method_not_allowed" }, 405, true);

    try {
      if (url.pathname === "/health") {
        const row = await env.DB.prepare("SELECT COUNT(*) AS count FROM subjects").first();
        return json({ ok: true, service: "tracelab-course-api-test", database: "connected", subjectRecords: row?.count ?? 0 }, 200, true);
      }

      if (url.pathname === "/v1/subjects") {
        const { results } = await env.DB.prepare(
          "SELECT s.subject_code AS subjectCode, s.display_name AS displayName, v.version_number AS version " +
          "FROM subjects s JOIN subject_content_versions v ON v.version_id = s.published_version_id " +
          "WHERE s.is_published = 1 AND v.status = 'published' ORDER BY s.subject_code"
        ).all();
        return json({ subjects: results ?? [], count: results?.length ?? 0 }, 200, true);
      }

      const match = url.pathname.match(/^\/v1\/subjects\/([A-Za-z0-9_-]+)$/);
      if (match) {
        const row = await env.DB.prepare(
          "SELECT s.subject_code AS subjectCode, s.display_name AS displayName, v.version_number AS version, " +
          "v.content_json AS content, v.content_sha256 AS sha256, v.created_at AS publishedAt " +
          "FROM subjects s JOIN subject_content_versions v ON v.version_id = s.published_version_id " +
          "WHERE s.subject_code = ? AND s.is_published = 1 AND v.status = 'published'"
        ).bind(match[1].toUpperCase()).first();
        if (!row) return json({ error: "subject_not_found" }, 404, true);
        let content;
        try { content = JSON.parse(row.content); } catch { return json({ error: "stored_content_invalid" }, 500, true); }
        return json({ subjectCode: row.subjectCode, displayName: row.displayName, version: row.version, sha256: row.sha256, publishedAt: row.publishedAt, content }, 200, true);
      }

      return json({ error: "not_found" }, 404, true);
    } catch {
      return json({ error: "internal_error", message: "Database request failed" }, 500, true);
    }
  }
};