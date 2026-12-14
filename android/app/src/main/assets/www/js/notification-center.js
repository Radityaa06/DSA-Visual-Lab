(() => {
 "use strict";
 const APP_VERSION_CODE = 29;
 const READ_KEY = "tracelab-android-notification-reads-v1";
 const CACHE_KEY = "tracelab-android-remote-config-v1";
 const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ({
  "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
 }[c]));
 const safeUrl = (value) => {
  try { const u = new URL(String(value || ""), window.location.href); return ["https:","http:"].includes(u.protocol) ? u.href : ""; }
  catch { return ""; }
 };
 const readIds = () => { try { const v=JSON.parse(localStorage.getItem(READ_KEY)||"[]"); return new Set(Array.isArray(v)?v.map(String):[]); } catch { return new Set(); } };
 const saveIds = (ids) => { try { localStorage.setItem(READ_KEY, JSON.stringify([...ids].slice(-200))); } catch {} };
 let config = null, items = [], unread = new Set(), overlay = null;

 function normalize(cfg) {
  config = cfg && typeof cfg === "object" ? cfg : {};
  const ac = config.androidConfig || {};
  const list = Array.isArray(config.notifications) ? config.notifications : [];
  items = list.map((n) => ({
   id: String(n.id || [n.title,n.created_at].join("-")),
   title: n.title || "TraceLab announcement",
   body: n.body || "",
   kind: n.kind || "announcement",
   link: safeUrl(n.link),
   createdAt: n.created_at || n.createdAt || "",
   type: "announcement"
  }));
  const latestCode = Number(ac.latestVersionCode || 0);
  if ((ac.forceUpdate || latestCode > APP_VERSION_CODE) && (ac.apkUrl || ac.updateMessage || ac.latestVersionName)) {
   items.unshift({
    id: "app-update-" + latestCode + "-" + String(ac.latestVersionName || ""),
    title: ac.forceUpdate ? "Important app update" : "TraceLab update available",
    body: ac.updateMessage || ("Version " + (ac.latestVersionName || latestCode) + " is available. You are using version 1.2.19."),
    kind: "update",
    link: safeUrl(ac.apkUrl),
    createdAt: "",
    type: "update",
    version: ac.latestVersionName || String(latestCode),
    force: !!ac.forceUpdate
   });
  }
  const read = readIds();
  unread = new Set(items.filter((n) => !read.has(n.id)).map((n) => n.id));
  render();
 }

 function ensureButton() {
  const right = document.querySelector("#tlMobileTopbar .tl-mtop-right");
  if (!right || document.getElementById("tlNotificationButton")) return;
  const button = document.createElement("button");
  button.type = "button";
  button.id = "tlNotificationButton";
  button.className = "tl-notification-button";
  button.setAttribute("aria-label", "Notifications");
  button.innerHTML = '<span aria-hidden="true">♧</span><i id="tlNotificationDot" hidden></i>';
  const theme = document.getElementById("tlMobileThemeBtn");
  right.insertBefore(button, theme || null);
  button.addEventListener("click", openInbox);
 }

 function render() {
  ensureButton();
  const dot = document.getElementById("tlNotificationDot");
  const button = document.getElementById("tlNotificationButton");
  if (dot) dot.hidden = unread.size === 0;
  if (button) button.setAttribute("aria-label", unread.size ? unread.size + " unread notifications" : "Notifications");
  if (overlay) renderInbox();
 }

 function markRead(id) {
  const read = readIds(); read.add(String(id)); saveIds(read); unread.delete(String(id));
 }

 function openInbox() {
  if (!overlay) {
   overlay = document.createElement("div");
   overlay.id = "tlNotificationOverlay";
   overlay.className = "tl-notification-overlay";
   overlay.innerHTML = '<button class="tl-notification-backdrop" type="button" aria-label="Close notifications"></button><section class="tl-notification-panel" role="dialog" aria-modal="true" aria-labelledby="tlNotificationTitle"><header class="tl-notification-head"><div><small>TRACELAB UPDATES</small><h2 id="tlNotificationTitle">Notifications</h2></div><button type="button" id="tlNotificationClose" aria-label="Close">×</button></header><div id="tlNotificationList" class="tl-notification-list"></div><footer><button type="button" id="tlNotificationReadAll">Mark all as read</button></footer></section>';
   document.body.appendChild(overlay);
   overlay.querySelector(".tl-notification-backdrop").addEventListener("click", closeInbox);
   overlay.querySelector("#tlNotificationClose").addEventListener("click", closeInbox);
   overlay.querySelector("#tlNotificationReadAll").addEventListener("click", () => {
    const read=readIds(); items.forEach((n)=>read.add(n.id)); saveIds(read); unread.clear(); render();
   });
   overlay.addEventListener("click", (event) => {
    const action=event.target.closest("[data-notification-id]");
    if (!action) return;
    const item=items.find((n)=>n.id===action.dataset.notificationId);
    if (!item) return;
    markRead(item.id);
    render();
    if (item.link) window.open(item.link, "_blank", "noopener,noreferrer");
   });
  }
  overlay.hidden = false;
  renderInbox();
  document.addEventListener("keydown", onKey);
 }
 function onKey(event) { if(event.key==="Escape") closeInbox(); }
 function closeInbox() { if(overlay) overlay.hidden=true; document.removeEventListener("keydown",onKey); }
 function renderInbox() {
  if (!overlay) return;
  const host=overlay.querySelector("#tlNotificationList");
  if (!host) return;
  if (!items.length) {
   host.innerHTML='<div class="tl-notification-empty"><b>You’re all caught up</b><span>New announcements and app updates will appear here.</span></div>';
   return;
  }
  host.innerHTML=items.map((n)=>{
   const isUnread=unread.has(n.id);
   const date=n.createdAt ? new Date(n.createdAt).toLocaleString() : (n.type==="update" ? "App update" : "Latest update");
   const badge=n.type==="update" ? (n.force?"REQUIRED UPDATE":"APP UPDATE") : String(n.kind||"ANNOUNCEMENT").replace(/[_-]/g," ").toUpperCase();
   return '<article class="tl-notification-item '+(isUnread?"is-unread":"")+'">'+
    '<div class="tl-notification-item-top"><span>'+esc(badge)+'</span><time>'+esc(date)+'</time></div>'+
    '<h3>'+esc(n.title)+'</h3><p>'+esc(n.body)+'</p>'+
    (n.type==="update" && n.version ? '<small class="tl-notification-version">Version '+esc(n.version)+' · Installed 1.2.19</small>' : '')+
    (n.link ? '<button type="button" data-notification-id="'+esc(n.id)+'">'+(n.type==="update"?"Download update":"Open announcement")+' →</button>' : '<button type="button" data-notification-id="'+esc(n.id)+'">Mark as read</button>')+
    '</article>';
  }).join("");
 }
 window.addEventListener("tracelab:remote-config-updated",(event)=>normalize(event.detail));
 try { const cached=localStorage.getItem(CACHE_KEY); if(cached) normalize(JSON.parse(cached)); } catch {}
 ensureButton();
})();