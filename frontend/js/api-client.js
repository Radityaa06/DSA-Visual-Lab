(function () {
 "use strict";
 const SUPABASE_URL = "https://lwzujhuudtdjhccqgtik.supabase.co";
 const SUPABASE_KEY = "sb_publishable_lweMy-MyUON0v-Yo36lZ3A_1vWFXYdy";
 const DEFAULT_CLOUD_API = "https://tracelab.jyothiradithya6675.workers.dev";
 const CLIENT_KEY = "tracelab-client-id";
 const API_BASE_KEY = "tracelab-api-url";

 function getClientId() {
  try {
   let id = localStorage.getItem(CLIENT_KEY);
   if (!id) {
    id = "stu_" + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
    localStorage.setItem(CLIENT_KEY, id);
   }
   return id;
  } catch (_e) {
   return "local";
  }
 }

 function resolveBaseUrl() {
  if (typeof window.TRACELAB_API_URL === "string" && window.TRACELAB_API_URL.trim()) {
   return window.TRACELAB_API_URL.trim().replace(/\/+$/, "");
  }
  try {
   const saved = localStorage.getItem(API_BASE_KEY);
   if (saved && saved.trim()) return saved.trim().replace(/\/+$/, "");
  } catch (_e) {}
  const meta = document.querySelector('meta[name="tracelab-api-base"]');
  const metaUrl = meta ? (meta.getAttribute("content") || "").trim() : "";
  if (metaUrl) return metaUrl.replace(/\/+$/, "");
  const host = window.location?.hostname || "";
  if (host === "localhost" || host === "127.0.0.1") {
   return window.location.port === "4000" ? window.location.origin : "http://" + host + ":4000";
  }
  if (host.endsWith(".github.io")) return DEFAULT_CLOUD_API;
  return window.location.origin || DEFAULT_CLOUD_API;
 }

 const client =
  window.__tracelabSupabaseClient ||
  (window.__tracelabSupabaseClient = window.supabase?.createClient(SUPABASE_URL, SUPABASE_KEY, {
   auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
  }) || null);

 const state = {
  baseUrl: resolveBaseUrl(),
  connected: false,
  info: null,
  authenticated: false,
  user: null,
  ready: false,
  lastError: null,
 };

 let healthPromise = null;
 let bootstrapPromise = null;

 async function authHeaders() {
  if (!client) return {};
  try {
   const { data, error } = await client.auth.getSession();
   if (error) throw error;
   const session = data.session;
   const token = session?.access_token;
   state.authenticated = !!token;
   state.user = session?.user || null;
   return token ? { authorization: "Bearer " + token } : {};
  } catch (e) {
   state.lastError = e.message || "session_unavailable";
   state.authenticated = false;
   state.user = null;
   return {};
  }
 }

 async function checkHealth() {
  if (!state.baseUrl || typeof fetch !== "function") {
   state.connected = false;
   return null;
  }
  if (healthPromise) return healthPromise;
  healthPromise = (async () => {
   const ctrl = typeof AbortController === "function" ? new AbortController() : null;
   const tid = ctrl ? setTimeout(() => ctrl.abort(), 5000) : 0;
   try {
    const res = await fetch(state.baseUrl + "/api/health", {
     headers: { accept: "application/json" },
     signal: ctrl ? ctrl.signal : undefined,
    });
    if (!res.ok) throw Error("health_status_" + res.status);
    const data = await res.json();
    if (!data?.ok) throw Error("invalid_health_response");
    state.connected = true;
    state.info = data;
    state.lastError = null;
    return data;
   } catch (e) {
    state.connected = false;
    state.lastError = e.message || "health_check_failed";
    return null;
   } finally {
    if (tid) clearTimeout(tid);
    healthPromise = null;
   }
  })();
  return healthPromise;
 }

 async function request(path, options = {}) {
  const health = state.connected ? state.info : await checkHealth();
  if (!health) throw Error(state.lastError || "api_unavailable");
  const headers = { accept: "application/json", ...(options.headers || {}) };
  const res = await fetch(state.baseUrl + path, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Error(data.error || "api_status_" + res.status);
  return data;
 }

 async function syncState(patch) {
  try {
   const headers = await authHeaders();
   if (!headers.authorization) return { ok: false, error: "authentication_required" };
   return await request("/api/v1/state", {
    method: "PUT",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(patch || {}),
   });
  } catch (e) {
   state.lastError = e.message || "state_sync_failed";
   return { ok: false, error: state.lastError };
  }
 }

 async function loadState() {
  try {
   const headers = await authHeaders();
   if (!headers.authorization) return { state: null, error: "authentication_required" };
   return await request("/api/v1/state", { headers });
  } catch (e) {
   state.lastError = e.message || "state_load_failed";
   return { state: null, error: state.lastError };
  }
 }

 async function searchRemote(query) {
  try {
   return await request("/api/v1/search?q=" + encodeURIComponent(query) + "&limit=9");
  } catch (_e) {
   return null;
  }
 }

 async function bootstrap() {
  if (bootstrapPromise) return bootstrapPromise;
  bootstrapPromise = (async () => {
   await checkHealth();
   const result = await loadState();
   state.ready = true;
   if (result?.state) {
    window.dispatchEvent(new CustomEvent("tracelab:cloud-state", { detail: { state: result.state } }));
   } else if (result?.error && result.error !== "authentication_required") {
    window.dispatchEvent(new CustomEvent("tracelab:sync-error", { detail: { error: result.error } }));
   }
   window.dispatchEvent(new CustomEvent("tracelab:auth-change", { detail: { signedIn: state.authenticated, user: state.user } }));
   return result;
  })().finally(() => {
   bootstrapPromise = null;
  });
  return bootstrapPromise;
 }

 if (client) {
  client.auth.onAuthStateChange((event, session) => {
   state.authenticated = !!session?.access_token;
   state.user = session?.user || null;
   window.dispatchEvent(new CustomEvent("tracelab:auth-change", { detail: { signedIn: state.authenticated, user: state.user } }));
   if (["INITIAL_SESSION", "SIGNED_IN", "TOKEN_REFRESHED"].includes(event)) {
    Promise.resolve().then(bootstrap);
   }
  });
 }

 window.TraceLabAPI = {
  state,
  client,
  getClientId,
  checkHealth,
  syncState,
  loadState,
  searchRemote,
  bootstrap,
 };
 window.addEventListener("tracelab:app-ready", bootstrap);
})();
