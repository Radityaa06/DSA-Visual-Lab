(function () {
 "use strict";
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
  const host = window.location && window.location.hostname ? window.location.hostname : "";
  if (host === "localhost" || host === "127.0.0.1") {
   if (window.location.port === "4000") return window.location.origin;
   return "http://" + host + ":4000";
  }
  return "https://tracelab.jyothiradithya6675.workers.dev";
 }

 const state = {
  baseUrl: resolveBaseUrl(),
  connected: false,
  info: null,
 };

 async function checkHealth() {
  if (!state.baseUrl || typeof fetch !== "function") {
   state.connected = false;
   return null;
  }
  const ctrl = typeof AbortController === "function" ? new AbortController() : null;
  const tid = ctrl ? setTimeout(() => ctrl.abort(), 1600) : 0;
  try {
   const res = await fetch(state.baseUrl + "/api/health", {
    headers: { accept: "application/json" },
    signal: ctrl ? ctrl.signal : undefined,
   });
   if (!res.ok) throw new Error("status_" + res.status);
   const data = await res.json();
   if (data && data.ok) {
    state.connected = true;
    state.info = data;
    return data;
   }
  } catch (_e) {
   state.connected = false;
  } finally {
   if (tid) clearTimeout(tid);
  }
  return null;
 }

 async function syncState(patch) {
  if (!state.connected || !state.baseUrl || typeof fetch !== "function") return null;
  try {
   const res = await fetch(
    state.baseUrl + "/api/v1/state?clientId=" + encodeURIComponent(getClientId()),
    {
     method: "PUT",
     headers: { "content-type": "application/json" },
     body: JSON.stringify(patch || {}),
    }
   );
   if (!res.ok) return null;
   return await res.json();
  } catch (_e) {
   return null;
  }
 }

 async function searchRemote(query) {
  if (!state.connected || !state.baseUrl || typeof fetch !== "function") return null;
  try {
   const res = await fetch(
    state.baseUrl + "/api/v1/search?q=" + encodeURIComponent(query) + "&limit=9"
   );
   if (!res.ok) return null;
   return await res.json();
  } catch (_e) {
   return null;
  }
 }

 async function getRemoteConfig() {
  if (!state.baseUrl || typeof fetch !== "function") return null;
  const ctrl = typeof AbortController === "function" ? new AbortController() : null;
  const tid = ctrl ? setTimeout(() => ctrl.abort(), 4500) : 0;
  try {
   const res = await fetch(state.baseUrl + "/api/v1/remote-config?target=android", {
    headers: { accept: "application/json" },
    signal: ctrl ? ctrl.signal : undefined,
   });
   if (!res.ok) return null;
   return await res.json();
  } catch (_e) {
   return null;
  } finally {
   if (tid) clearTimeout(tid);
  }
 }

 window.TraceLabAPI = {
  state,
  getClientId,
  checkHealth,
  syncState,
  searchRemote,
  getRemoteConfig,
 };

 window.addEventListener("tracelab:app-ready", () => {
  checkHealth();
 });
})();
