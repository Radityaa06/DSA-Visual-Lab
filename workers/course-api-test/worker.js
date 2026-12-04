const ADMIN_EMAIL = "jyothiradithya6675@gmail.com";
const ACCESS_ISSUER = "https://orange-term-fe90.cloudflareaccess.com";
const ACCESS_AUD = "7ece9615c2c766e47b73d5559ef411b036b8e296ae4c1419b7f7b774fc245cf0";
const JWKS_URL = ACCESS_ISSUER + "/cdn-cgi/access/certs";
const encoder = new TextEncoder();
const ADMIN_HTML = "<!doctype html><html><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>TraceLab Admin</title><style>\n*{box-sizing:border-box}body{margin:0;background:#0b1020;color:#e8edf5;font:14px Inter,system-ui,sans-serif}.wrap{max-width:1250px;margin:auto;padding:32px}.top,.line{display:flex;justify-content:space-between;align-items:center;gap:16px}.brand{color:#91d9ff;font-weight:800;letter-spacing:.12em;font-size:12px}.user{border:1px solid #34445d;border-radius:30px;padding:9px 13px;color:#bdcbe0;font-size:12px}h1{font-size:34px;margin:8px 0}.sub{color:#9aabc2;margin:0}.warn{margin:24px 0;background:#2d271a;border:1px solid #6a5730;color:#f1d99f;padding:14px;border-radius:10px}.stats{display:grid;grid-template-columns:repeat(4,1fr);gap:12px}.stat,.card,.panel{background:#151f32;border:1px solid #2b3b54;border-radius:12px;padding:16px}.stat span{display:block;color:#94a5bc;font-size:12px}.stat b{display:block;font-size:27px;margin-top:7px}.line{margin:25px 0 13px}.line h2{font-size:17px}input{background:#0d1728;border:1px solid #34445d;border-radius:8px;padding:10px;color:white;max-width:290px;width:100%}.cards{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}.card{color:inherit;text-align:left;cursor:pointer}.card:hover{border-color:#8bd1ff}.pill{font-size:10px;border-radius:30px;padding:5px 8px;background:#3b301d;color:#f1d99f;text-transform:uppercase}.name{color:#a9b8cc;margin:13px 0}.foot,small{color:#91a2ba;font-size:11px}.panel{margin-top:16px}.version{display:flex;width:100%;justify-content:space-between;align-items:center;text-align:left;background:#0d1728;color:white;border:1px solid #34445d;border-radius:8px;padding:12px;margin:8px 0;cursor:pointer}.version small{display:block;margin-top:4px}pre{white-space:pre-wrap;word-break:break-word;max-height:500px;overflow:auto;background:#08111e;padding:15px;border-radius:9px;color:#c9d9eb;font:12px/1.6 monospace}.hidden{display:none!important}.empty{padding:28px;text-align:center;color:#9aabc2;border:1px dashed #40516a;border-radius:10px}.back{background:transparent;color:#e8edf5;border:1px solid #40516a;padding:9px;border-radius:8px}@media(max-width:800px){.cards{grid-template-columns:repeat(2,1fr)}.wrap{padding:20px}}@media(max-width:540px){.stats,.cards{grid-template-columns:1fr}.top,.line{align-items:flex-start;flex-direction:column}input{max-width:none}.user{white-space:normal}}\n</style></head><body><main class=\"wrap\"><header class=\"top\"><div><div class=\"brand\">TRACELAB / ADMIN</div><h1>Course control center</h1><p class=\"sub\">Review course records, edit draft copies, and inspect immutable version snapshots.</p></div><div class=\"user\" id=\"user\">Checking admin session…</div></header><div class=\"warn\"><b>TEST DRAFT WORKFLOW</b> · Draft edits create new immutable versions with audit records. Deleting and publishing remain disabled. Isolated test database only; production is untouched.</div><section id=\"home\"><div class=\"stats\"><div class=\"stat\"><span>Subjects</span><b id=\"subjects\">—</b></div><div class=\"stat\"><span>Versions</span><b id=\"versionsTotal\">—</b></div><div class=\"stat\"><span>Published</span><b id=\"published\">—</b></div><div class=\"stat\"><span>Draft only</span><b id=\"drafts\">—</b></div></div><div class=\"line\"><h2>Course subjects</h2><input id=\"search\" placeholder=\"Search subject…\" aria-label=\"Search subject\"></div><div class=\"cards\" id=\"cards\"><div class=\"empty\">Loading subjects…</div></div></section><section id=\"detail\" class=\"hidden\"><div class=\"line\"><div><div class=\"brand\">SUBJECT RECORD</div><h2 id=\"subjectTitle\"></h2><p class=\"sub\" id=\"subjectStatus\"></p></div><button class=\"back\" id=\"back\">← All subjects</button></div><div class=\"panel\"><div class=\"line\"><h2>Version history</h2><span id=\"versionCount\" class=\"sub\"></span></div><div id=\"versionList\"></div></div><h3 id=\"snapshotTitle\">Content snapshot</h3><pre id=\"snapshot\">Select a version.</pre><div class=\"panel\"><div class=\"line\"><h2>Draft editor</h2><span class=\"sub\">Creates a new immutable version</span></div><p class=\"sub\">Choose a snapshot, edit its JSON, then save as a new draft. Existing versions are never overwritten.</p><button class=\"back\" id=\"editButton\" type=\"button\">Edit selected snapshot</button><div id=\"editor\" class=\"hidden\"><textarea id=\"editorContent\" spellcheck=\"false\" style=\"display:block;width:100%;min-height:340px;margin:14px 0;background:#08111e;color:#d8e6f7;border:1px solid #40516a;border-radius:9px;padding:14px;font:12px/1.6 monospace\"></textarea><div class=\"line\"><span id=\"saveMessage\" class=\"sub\">Unsaved changes</span><div><button class=\"back\" id=\"cancelEdit\" type=\"button\">Cancel</button> <button class=\"back\" id=\"saveDraft\" type=\"button\">Save as new draft</button></div></div></div></div></section><p class=\"foot\">TraceLab Admin Console · Test environment · Access protected · No-cache data</p></main><script>\n(function(){var rows=[],activeSubject=null,latestVersion=0,selectedContent=null;function $(id){return document.getElementById(id)}function esc(v){return String(v==null?\"\":v).replace(/[&<>\"']/g,function(c){return {\"&\":\"&amp;\",\"<\":\"&lt;\",\">\":\"&gt;\",'\"':\"&quot;\",\"'\":\"&#39;\"}[c]})}async function api(path){var r=await fetch(path,{credentials:\"same-origin\",headers:{accept:\"application/json\"}});if(!r.ok)throw Error(\"API request failed: \"+r.status);return r.json()}function draw(q){q=(q||\"\").toLowerCase();var list=rows.filter(function(s){return(s.subjectCode+\" \"+s.displayName).toLowerCase().includes(q)});$(\"cards\").innerHTML=list.length?list.map(function(s){return '<button class=\"card\" data-code=\"'+esc(s.subjectCode)+'\"><div class=\"line\"><b>'+esc(s.subjectCode)+'</b><span class=\"pill\">'+(s.isPublished?\"Published\":\"Draft\")+'</span></div><div class=\"name\">'+esc(s.displayName)+'</div><div class=\"foot\">'+s.versionCount+' version(s) · Latest v'+esc(s.latestVersion)+' →</div></button>'}).join(\"\"):'<div class=\"empty\">No matching subjects.</div>';Array.prototype.forEach.call($(\"cards\").querySelectorAll(\"[data-code]\"),function(b){b.onclick=function(){openSubject(b.dataset.code)}})}async function openSubject(code){activeSubject=code;selectedContent=null;$(\"editor\").classList.add(\"hidden\");$(\"home\").classList.add(\"hidden\");$(\"detail\").classList.remove(\"hidden\");$(\"subjectTitle\").textContent=code;$(\"subjectStatus\").textContent=\"Loading \"+code+\"…\";$(\"versionCount\").textContent=\"\";$(\"versionList\").innerHTML=\"<div class=\\\"empty\\\">Loading version history…</div>\";$(\"snapshotTitle\").textContent=\"Loading content snapshot\";$(\"snapshot\").textContent=\"Fetching \"+code+\" from the test database…\";try{var d=await api(\"/admin/subjects/\"+encodeURIComponent(code));if(d.subjectCode!==code){throw Error(\"Subject mismatch: requested \"+code+\" but API returned \"+d.subjectCode)}$(\"subjectTitle\").textContent=d.subjectCode+\" · \"+d.displayName;$(\"subjectStatus\").textContent=d.isPublished?\"Published\":\"Unpublished · draft versions\";latestVersion=d.versions.reduce(function(n,v){return Math.max(n,Number(v.version)||0)},0);$(\"versionCount\").textContent=d.versions.length+\" version(s)\";$(\"versionList\").innerHTML=d.versions.map(function(v,i){return '<button class=\"version\" data-index=\"'+i+'\"><span>Version '+esc(v.version)+'<small>'+esc(v.versionId)+'</small></span><span class=\"pill\">'+esc(v.status)+'</span></button>'}).join(\"\");function choose(i){var v=d.versions[i];selectedContent=v.content;$(\"snapshotTitle\").textContent=code+\" · v\"+v.version+\" · \"+v.status;$(\"snapshot\").textContent=JSON.stringify(v.content,null,2)}Array.prototype.forEach.call($(\"versionList\").querySelectorAll(\"[data-index]\"),function(b){b.onclick=function(){choose(Number(b.dataset.index))}});if(d.versions.length)choose(0)}catch(e){$(\"subjectStatus\").textContent=e.message}}\n$(\"editButton\").onclick=function(){if(!selectedContent){$(\"saveMessage\").textContent=\"Select a version first.\";return}$(\"editorContent\").value=JSON.stringify(selectedContent,null,2);$(\"saveMessage\").textContent=\"Editing a copy. Original snapshot stays unchanged.\"; $(\"editor\").classList.remove(\"hidden\")};\n$(\"cancelEdit\").onclick=function(){$(\"editor\").classList.add(\"hidden\")};\n$(\"saveDraft\").onclick=async function(){var btn=$(\"saveDraft\");btn.disabled=true;$(\"saveMessage\").textContent=\"Saving new draft…\";try{var content=JSON.parse($(\"editorContent\").value);if(!content||typeof content!==\"object\"||Array.isArray(content))throw Error(\"JSON must be an object\");if(content.subjectCode!==activeSubject)throw Error(\"subjectCode must remain \"+activeSubject);var response=await fetch(\"/admin/subjects/\"+encodeURIComponent(activeSubject)+\"/versions\",{method:\"POST\",credentials:\"same-origin\",headers:{\"content-type\":\"application/json\",\"accept\":\"application/json\"},body:JSON.stringify({content:content,expectedLatestVersion:latestVersion})});var result=await response.json();if(!response.ok)throw Error(result.error||\"Save failed\");$(\"saveMessage\").textContent=\"Saved version \"+result.version+\" · audit \"+result.auditId;await openSubject(activeSubject)}catch(e){$(\"saveMessage\").textContent=\"Not saved: \"+e.message}finally{btn.disabled=false}};\n$(\"search\").oninput=function(){draw(this.value)};$(\"back\").onclick=function(){$(\"detail\").classList.add(\"hidden\");$(\"home\").classList.remove(\"hidden\")};(async function(){try{var me=await api(\"/admin/whoami\");$(\"user\").textContent=me.identity.email;var d=await api(\"/admin/subjects\");rows=d.subjects||[];$(\"subjects\").textContent=rows.length;$(\"versionsTotal\").textContent=rows.reduce(function(n,s){return n+Number(s.versionCount||0)},0);$(\"published\").textContent=rows.filter(function(s){return !!s.isPublished}).length;$(\"drafts\").textContent=rows.filter(function(s){return !s.isPublished}).length;draw(\"\")}catch(e){$(\"user\").textContent=\"Session/API error\";$(\"cards\").innerHTML='<div class=\"empty\">'+esc(e.message)+'. Refresh and sign in again.</div>'}})()})();\n</script></body></html>";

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


async function sha256Hex(value) {
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(value));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function createDraftVersion(request, env, identity, subjectCode) {
  const origin = request.headers.get("origin");
  const requestUrl = new URL(request.url);
  if (origin && origin !== requestUrl.origin) return json({ error: "origin_not_allowed" }, 403);
  if (request.headers.get("sec-fetch-site") === "cross-site") return json({ error: "cross_site_request_denied" }, 403);
  if (!(request.headers.get("content-type") || "").toLowerCase().startsWith("application/json")) {
    return json({ error: "application_json_required" }, 415);
  }
  const length = Number(request.headers.get("content-length") || 0);
  if (length > 1024 * 1024) return json({ error: "payload_too_large" }, 413);
  let raw;
  try { raw = await request.text(); } catch { return json({ error: "invalid_body" }, 400); }
  if (encoder.encode(raw).byteLength > 1024 * 1024) return json({ error: "payload_too_large" }, 413);
  let payload;
  try { payload = JSON.parse(raw); } catch { return json({ error: "invalid_json" }, 400); }
  if (!payload || typeof payload !== "object" || Array.isArray(payload) ||
      !payload.content || typeof payload.content !== "object" || Array.isArray(payload.content)) {
    return json({ error: "content_object_required" }, 400);
  }
  const content = payload.content;
  if (typeof content.subjectCode !== "string" || content.subjectCode.toUpperCase() !== subjectCode) {
    return json({ error: "content_subject_mismatch" }, 400);
  }
  const normalizedContent = JSON.stringify(content);
  if (encoder.encode(normalizedContent).byteLength > 1024 * 1024) return json({ error: "content_too_large" }, 413);
  const subject = await env.DB.prepare("SELECT subject_code FROM subjects WHERE subject_code = ?").bind(subjectCode).first();
  if (!subject) return json({ error: "subject_not_found" }, 404);

  const latest = await env.DB.prepare(
    "SELECT version_number, version_id FROM subject_content_versions WHERE subject_code = ? ORDER BY version_number DESC LIMIT 1"
  ).bind(subjectCode).first();
  const latestVersion = Number(latest?.version_number || 0);
  if (payload.expectedLatestVersion !== undefined &&
      (!Number.isInteger(payload.expectedLatestVersion) || payload.expectedLatestVersion !== latestVersion)) {
    return json({ error: "version_conflict", expectedLatestVersion: payload.expectedLatestVersion, actualLatestVersion: latestVersion }, 409);
  }

  const versionNumber = latestVersion + 1;
  const versionId = "draft-" + crypto.randomUUID();
  const contentSha = await sha256Hex(normalizedContent);
  const sourceCommit = typeof content.sourceBlobSha === "string" && /^[a-f0-9]{40}$/i.test(content.sourceBlobSha)
    ? content.sourceBlobSha : "admin-edited";
  const auditId = crypto.randomUUID();
  try {
    await env.DB.batch([
      env.DB.prepare(
        "INSERT INTO subject_content_versions (version_id, subject_code, version_number, status, content_json, source_commit, content_sha256, created_by) " +
        "VALUES (?, ?, ?, 'draft', ?, ?, ?, ?)"
      ).bind(versionId, subjectCode, versionNumber, normalizedContent, sourceCommit, contentSha, identity.email),
      env.DB.prepare(
        "INSERT INTO admin_audit_log (audit_id, actor_identity, action, subject_code, version_id, details_json) " +
        "VALUES (?, ?, 'draft_version_created', ?, ?, ?)"
      ).bind(auditId, identity.email, subjectCode, versionId, JSON.stringify({
        versionNumber,
        previousVersionId: latest?.version_id || null,
        contentSha256: contentSha,
        contentBytes: encoder.encode(normalizedContent).byteLength
      }))
    ]);
  } catch (error) {
    return json({ error: "draft_save_failed", message: "The version may have changed concurrently; refresh and retry." }, 409);
  }
  return json({
    saved: true,
    subjectCode,
    versionId,
    version: versionNumber,
    status: "draft",
    sha256: contentSha,
    auditId
  }, 201);
}

async function handleAdmin(request, env, url) {
  let identity;
  try {
    identity = await verifyAccessIdentity(request);
  } catch {
    return json({ error: "access_denied" }, 403);
  }

  if (request.method !== "GET" && request.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  if (url.pathname === "/admin" || url.pathname === "/admin/") return new Response(ADMIN_HTML, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff", "referrer-policy": "same-origin" } });

  const createMatch = url.pathname.match(/^\/admin\/subjects\/([A-Za-z0-9_-]+)\/versions$/);
  if (createMatch && request.method === "POST") {
    return createDraftVersion(request, env, identity, createMatch[1].toUpperCase());
  }
  if (request.method !== "GET") return json({ error: "method_not_allowed" }, 405);

  if (url.pathname === "/admin/audit" && request.method === "GET") {
    const subjectCode = url.searchParams.get("subjectCode");
    const rows = subjectCode
      ? await env.DB.prepare(
          "SELECT audit_id AS auditId, actor_identity AS actor, action, subject_code AS subjectCode, version_id AS versionId, details_json AS details, created_at AS createdAt FROM admin_audit_log WHERE subject_code = ? ORDER BY created_at DESC LIMIT 100"
        ).bind(subjectCode.toUpperCase()).all()
      : await env.DB.prepare(
          "SELECT audit_id AS auditId, actor_identity AS actor, action, subject_code AS subjectCode, version_id AS versionId, details_json AS details, created_at AS createdAt FROM admin_audit_log ORDER BY created_at DESC LIMIT 100"
        ).all();
    return json({ events: (rows.results || []).map((row) => ({ ...row, details: JSON.parse(row.details || "{}") })), count: rows.results?.length || 0 });
  }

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