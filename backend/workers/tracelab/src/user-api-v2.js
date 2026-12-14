import { apiV2Failure, apiV2Success } from "../../../api/v2-contract.js";

const LEGACY_STATE_MIGRATION = "legacy-user-state-v1";
const EMPTY_STATE = { theme: "light", progress: {}, bookmarks: [], lastTopic: null };
const COURSE_CODE_PATTERN = /^[A-Z0-9_-]{2,16}$/;
const TOPIC_KEY_PATTERN = /^\d{1,4}-\d{1,4}$/;

class StateInputError extends Error {
  constructor(message) {
    super(message);
    this.name = "StateInputError";
  }
}

class LegacyStateError extends Error {
  constructor() {
    super("Legacy learning state is malformed.");
    this.name = "LegacyStateError";
  }
}

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function hasOwn(value, key) {
  return Object.prototype.hasOwnProperty.call(value, key);
}

function normalizeTopicReference(value, fieldName) {
  if (!isRecord(value)) throw new StateInputError(`${fieldName} must be a topic reference.`);
  const code = typeof value.code === "string" ? value.code.trim().toUpperCase() : "";
  const name = typeof value.name === "string" ? value.name.trim() : "";
  if (
    !COURSE_CODE_PATTERN.test(code) ||
    !Number.isInteger(value.i) ||
    value.i < 0 ||
    !Number.isInteger(value.j) ||
    value.j < 0 ||
    !name ||
    name.length > 160
  ) {
    throw new StateInputError(`${fieldName} must include a valid course, unit, topic, and name.`);
  }
  return { code, i: value.i, j: value.j, name };
}

function normalizeProgress(value) {
  if (!isRecord(value)) throw new StateInputError("progress must be an object keyed by course code.");
  const progress = {};
  for (const [rawCode, keys] of Object.entries(value)) {
    const code = rawCode.trim().toUpperCase();
    if (!COURSE_CODE_PATTERN.test(code) || !Array.isArray(keys) || keys.length > 5000) {
      throw new StateInputError("progress contains an invalid course entry.");
    }
    const normalizedKeys = keys.map((key) => {
      if (typeof key !== "string" || !TOPIC_KEY_PATTERN.test(key)) {
        throw new StateInputError("progress contains an invalid topic key.");
      }
      return key;
    });
    progress[code] = [...new Set(normalizedKeys)];
  }
  return progress;
}

function normalizeBookmarks(value) {
  if (!Array.isArray(value) || value.length > 100) {
    throw new StateInputError("bookmarks must be an array of at most 100 topics.");
  }
  const unique = new Map();
  for (const bookmark of value) {
    const normalized = normalizeTopicReference(bookmark, "bookmark");
    unique.set(`${normalized.code}:${normalized.i}:${normalized.j}`, normalized);
  }
  return [...unique.values()];
}

function parseLegacyState(serialized) {
  let value;
  try {
    value = JSON.parse(serialized);
  } catch {
    throw new LegacyStateError();
  }
  if (!isRecord(value)) throw new LegacyStateError();

  try {
    const theme = value.theme === undefined ? "light" : value.theme;
    if (theme !== "light" && theme !== "dark") throw new StateInputError("invalid legacy theme");
    return {
      theme,
      progress: value.progress === undefined ? {} : normalizeProgress(value.progress),
      bookmarks: value.bookmarks === undefined ? [] : normalizeBookmarks(value.bookmarks),
      lastTopic:
        value.lastTopic === undefined || value.lastTopic === null
          ? null
          : normalizeTopicReference(value.lastTopic, "lastTopic"),
    };
  } catch {
    throw new LegacyStateError();
  }
}

function parseStatePatch(payload) {
  if (!isRecord(payload)) throw new StateInputError("Request body must be an object.");
  const allowedFields = new Set(["theme", "progress", "bookmarks", "lastTopic"]);
  if (Object.keys(payload).some((key) => !allowedFields.has(key))) {
    throw new StateInputError("Request contains an unsupported field.");
  }

  const patch = {};
  if (hasOwn(payload, "theme")) {
    if (payload.theme !== "light" && payload.theme !== "dark") {
      throw new StateInputError("theme must be light or dark.");
    }
    patch.theme = payload.theme;
  }
  if (hasOwn(payload, "progress")) patch.progress = normalizeProgress(payload.progress);
  if (hasOwn(payload, "bookmarks")) patch.bookmarks = normalizeBookmarks(payload.bookmarks);
  if (hasOwn(payload, "lastTopic")) {
    patch.lastTopic =
      payload.lastTopic === null ? null : normalizeTopicReference(payload.lastTopic, "lastTopic");
  }
  return patch;
}

function parseStoredTopicReference(serialized) {
  if (!serialized) return null;
  try {
    return JSON.parse(serialized);
  } catch {
    throw new Error("Stored learning state contains invalid topic data.");
  }
}

async function readNormalizedState(db, userId) {
  const [stateRow, progressResult, bookmarkResult] = await Promise.all([
    db.prepare(
      "SELECT theme, last_topic_json, updated_at FROM member_learning_state WHERE user_id = ?"
    ).bind(userId).first(),
    db.prepare(
      "SELECT subject_code, topic_key FROM member_topic_progress WHERE user_id = ? ORDER BY subject_code, topic_key"
    ).bind(userId).all(),
    db.prepare(
      `SELECT subject_code, unit_index, topic_index, topic_name
       FROM member_topic_bookmarks WHERE user_id = ?
       ORDER BY created_at DESC, subject_code, unit_index, topic_index`
    ).bind(userId).all(),
  ]);
  const progress = {};
  for (const row of progressResult.results || []) {
    if (!progress[row.subject_code]) progress[row.subject_code] = [];
    progress[row.subject_code].push(row.topic_key);
  }
  const bookmarks = (bookmarkResult.results || []).map((row) => ({
    code: row.subject_code,
    i: Number(row.unit_index),
    j: Number(row.topic_index),
    name: row.topic_name,
  }));
  return {
    theme: stateRow?.theme || "light",
    progress,
    bookmarks,
    lastTopic: parseStoredTopicReference(stateRow?.last_topic_json),
    updatedAt: stateRow?.updated_at || null,
  };
}

function stateSnapshot(state) {
  return {
    theme: state.theme,
    progress: state.progress,
    bookmarks: state.bookmarks,
    lastTopic: state.lastTopic,
  };
}

async function sha256(value) {
  const digest = await globalThis.crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(value),
  );
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

function stateStatements(
  db,
  userId,
  state,
  updatedAt,
  sourceUpdatedAt,
  sourceSha256,
  mirrorLegacy,
  serializedSnapshot = null,
) {
  const statements = [
    db.prepare("DELETE FROM member_topic_progress WHERE user_id = ?").bind(userId),
    db.prepare("DELETE FROM member_topic_bookmarks WHERE user_id = ?").bind(userId),
    db.prepare(
      `INSERT INTO member_learning_state (user_id, theme, last_topic_json, updated_at)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(user_id) DO UPDATE SET theme = excluded.theme,
         last_topic_json = excluded.last_topic_json, updated_at = excluded.updated_at`
    ).bind(userId, state.theme, state.lastTopic ? JSON.stringify(state.lastTopic) : null, updatedAt),
  ];

  statements.push(
    db.prepare(
      `INSERT INTO member_topic_progress (user_id, subject_code, topic_key, completed_at)
       SELECT ?, courses.key, topics.value, ?
       FROM json_each(?) AS courses
       CROSS JOIN json_each(courses.value) AS topics`
    ).bind(userId, updatedAt, JSON.stringify(state.progress)),
  );
  statements.push(
    db.prepare(
      `INSERT INTO member_topic_bookmarks
         (user_id, subject_code, unit_index, topic_index, topic_name, created_at)
       SELECT ?, json_extract(bookmarks.value, '$.code'),
         CAST(json_extract(bookmarks.value, '$.i') AS INTEGER),
         CAST(json_extract(bookmarks.value, '$.j') AS INTEGER),
         json_extract(bookmarks.value, '$.name'), ?
       FROM json_each(?) AS bookmarks`
    ).bind(userId, updatedAt, JSON.stringify(state.bookmarks)),
  );

  if (mirrorLegacy) {
    statements.push(
      db.prepare(
        `INSERT INTO user_state (user_id, state_json, updated_at) VALUES (?, ?, ?)
         ON CONFLICT(user_id) DO UPDATE SET state_json = excluded.state_json,
           updated_at = excluded.updated_at`
      ).bind(userId, serializedSnapshot, updatedAt),
    );
  }

  statements.push(
    db.prepare(
      `INSERT INTO user_state_migrations
         (user_id, migration_key, source_updated_at, source_sha256, completed_at)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(user_id, migration_key) DO UPDATE SET
         source_updated_at = excluded.source_updated_at,
         source_sha256 = excluded.source_sha256,
         completed_at = excluded.completed_at`
    ).bind(userId, LEGACY_STATE_MIGRATION, sourceUpdatedAt, sourceSha256, updatedAt),
  );
  return statements;
}

async function syncLegacyState(db, userId) {
  const [legacyRow, migrationRow] = await Promise.all([
    db.prepare("SELECT state_json, updated_at FROM user_state WHERE user_id = ?").bind(userId).first(),
    db.prepare(
      "SELECT source_updated_at, source_sha256 FROM user_state_migrations WHERE user_id = ? AND migration_key = ?"
    ).bind(userId, LEGACY_STATE_MIGRATION).first(),
  ]);

  const legacyHash = legacyRow ? await sha256(legacyRow.state_json) : null;
  if (migrationRow && (!legacyRow || migrationRow.source_sha256 === legacyHash)) return;

  const legacyState = legacyRow ? parseLegacyState(legacyRow.state_json) : { ...EMPTY_STATE };
  const updatedAt = legacyRow?.updated_at || new Date().toISOString();
  await db.batch(
    stateStatements(
      db,
      userId,
      legacyState,
      updatedAt,
      legacyRow?.updated_at || null,
      legacyHash,
      false,
    ),
  );
}

function mergeState(state, patch) {
  return {
    theme: patch.theme ?? state.theme,
    progress: patch.progress ? { ...state.progress, ...patch.progress } : state.progress,
    bookmarks: patch.bookmarks ?? state.bookmarks,
    lastTopic: hasOwn(patch, "lastTopic") ? patch.lastTopic : state.lastTopic,
  };
}

export async function handleUserApiV2(
  request,
  env,
  path,
  { json, identity, ensureUserProfile, readBody },
) {
  const profileRoute = path === "/v2/me";
  const stateRoute = path === "/v2/me/learning-state";
  if (!profileRoute && !stateRoute) return null;

  if (profileRoute && request.method !== "GET") {
    return json(apiV2Failure("method_not_allowed", "This route only supports GET."), 405, request);
  }
  if (stateRoute && !["GET", "PUT"].includes(request.method)) {
    return json(apiV2Failure("method_not_allowed", "This route supports GET and PUT."), 405, request);
  }

  const db = env?.DB;
  if (!db) {
    return json(apiV2Failure("database_unavailable", "Account data is unavailable."), 503, request);
  }

  let user;
  try {
    user = await identity(request);
  } catch (error) {
    console.error("TraceLab Supabase identity verification failed", error);
    return json(apiV2Failure("identity_provider_unavailable", "Sign-in verification is temporarily unavailable."), 503, request);
  }
  if (!user) {
    return json(apiV2Failure("authentication_required", "Sign in to access this resource."), 401, request);
  }

  let profile;
  try {
    profile = await ensureUserProfile(db, env, user);
  } catch (error) {
    console.error("TraceLab account profile lookup failed", error);
    return json(apiV2Failure("profile_unavailable", "Account data is temporarily unavailable."), 503, request);
  }

  if (profileRoute) return json(apiV2Success({ profile }), 200, request);
  if (request.method === "PUT" && profile.isRestricted) {
    return json(apiV2Failure("account_restricted", "This account cannot update learning state."), 403, request);
  }

  try {
    await syncLegacyState(db, user.id);
    if (request.method === "GET") {
      return json(apiV2Success({ state: await readNormalizedState(db, user.id) }), 200, request);
    }

    let payload;
    try {
      payload = await readBody(request);
    } catch (error) {
      const tooLarge = error?.message === "payload_too_large";
      return json(
        apiV2Failure(tooLarge ? "payload_too_large" : "invalid_request", tooLarge ? "Request body is too large." : "Request body must contain valid JSON."),
        tooLarge ? 413 : 400,
        request,
      );
    }

    let patch;
    try {
      patch = parseStatePatch(payload);
    } catch (error) {
      if (error instanceof StateInputError) {
        return json(apiV2Failure("invalid_learning_state", error.message), 400, request);
      }
      throw error;
    }

    const current = await readNormalizedState(db, user.id);
    const next = mergeState(current, patch);
    const updatedAt = new Date().toISOString();
    const serializedSnapshot = JSON.stringify(stateSnapshot(next));
    await db.batch(
      stateStatements(
        db,
        user.id,
        next,
        updatedAt,
        updatedAt,
        await sha256(serializedSnapshot),
        true,
        serializedSnapshot,
      ),
    );
    return json(apiV2Success({ state: { ...next, updatedAt } }), 200, request);
  } catch (error) {
    if (error instanceof LegacyStateError) {
      return json(
        apiV2Failure("legacy_state_invalid", "Existing learning data could not be migrated; the original data was preserved."),
        409,
        request,
      );
    }
    console.error("TraceLab learning state request failed", error);
    return json(apiV2Failure("learning_state_unavailable", "Learning data is temporarily unavailable."), 503, request);
  }
}
