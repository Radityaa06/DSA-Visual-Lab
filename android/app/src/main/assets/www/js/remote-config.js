(() => {
 "use strict";

 const CACHE_KEY = "tracelab-android-remote-config-v1";
 const APP_VERSION_CODE = 29;
 const DISMISS_KEY = "tracelab-android-dismissed-banner-v1";

 function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
 }

 function applyConfig(cfg) {
  if (!cfg || typeof cfg !== "object") return;
  const ac = cfg.androidConfig || {};
  const ff = ac.featureFlags || {};

  // Toggle bottom tabs dynamically
  const nav = document.getElementById("tracelab-mobile-app-nav");
  if (nav) {
   const cBtn = nav.querySelector('[data-tab="courses"]');
   const sBtn = nav.querySelector('[data-tab="studio"]');
   const nBtn = nav.querySelector('[data-tab="notes"]');
   if (cBtn) cBtn.hidden = ff.courses === false;
   if (sBtn) sBtn.hidden = ff.studio === false;
   if (nBtn) nBtn.hidden = ff.notes === false;
  }

  // Optional Maintenance Lock controlled from Admin Panel
  let maint = document.getElementById("tlAndroidMaintLock");
  if (ac.maintenanceMode) {
   if (!maint) {
    maint = document.createElement("div");
    maint.id = "tlAndroidMaintLock";
    maint.style.cssText =
     "position:fixed;inset:0;z-index:99999;background:#f8fafc;color:#0f172a;display:grid;place-items:center;padding:24px;text-align:center;";
    document.body.appendChild(maint);
   }
   maint.innerHTML =
    `<div style="max-width:420px;background:#fff;border:1px solid #cbd5e1;border-radius:20px;padding:26px;box-shadow:0 18px 40px rgba(15,23,42,.12)">` +
    `<strong style="font-size:12px;letter-spacing:.1em;color:#2563eb;text-transform:uppercase">Maintenance</strong>` +
    `<h2 style="margin:10px 0 8px">TraceLab Mobile Update</h2>` +
    `<p style="margin:0;color:#475569;font-size:14.5px;line-height:1.55">${esc(ac.maintenanceMessage || "App is updating. Check back soon.")}</p>` +
    `</div>`;
   return;
  } else if (maint) {
   maint.remove();
  }

  // In-app admin banner / latest notification / update notice
  const topBannerMsg =
   ac.bannerText ||
   cfg.banner?.text ||
   (Array.isArray(cfg.notifications) && cfg.notifications[0] ? `${cfg.notifications[0].title}: ${cfg.notifications[0].body}` : "");

  const needsUpdate = !!ac.forceUpdate || Number(ac.latestVersionCode || 0) > APP_VERSION_CODE;

  const bannerId = String(ac.bannerId || cfg.banner?.id || cfg.notifications?.[0]?.id || topBannerMsg || "");
  let dismissed = "";
  try { dismissed = localStorage.getItem(DISMISS_KEY) || ""; } catch {}
  const bannerDismissed = !!bannerId && dismissed === bannerId;
  let bar = document.getElementById("tlAndroidRemoteBar");
  if ((topBannerMsg && !bannerDismissed) || needsUpdate) {
   if (!bar) {
    bar = document.createElement("div");
    bar.id = "tlAndroidRemoteBar";
    bar.style.cssText =
     "margin:10px 14px 0;padding:10px 14px;border-radius:14px;background:#eff6ff;border:1px solid #bfdbfe;color:#1e3a8a;font-size:12.5px;display:flex;align-items:center;justify-content:space-between;gap:10px;z-index:20;position:relative;";
    const layout = document.getElementById("appLayout");
    if (layout && layout.parentNode) layout.parentNode.insertBefore(bar, layout);
   }
   if (needsUpdate && ac.apkUrl) {
    bar.innerHTML =
     `<span><b>Update v${esc(ac.latestVersionName || "")}</b> available from Admin Center</span>` +
     `<a href="${esc(ac.apkUrl)}" target="_blank" rel="noopener" style="padding:5px 10px;border-radius:9px;background:#2563eb;color:#fff;text-decoration:none;font-weight:700;font-size:11.5px;white-space:nowrap">Download APK</a>`;
   } else {
    bar.innerHTML = `<span>📢 ${esc(topBannerMsg)}</span><button type="button" style="border:0;background:transparent;color:#1e3a8a;font-size:16px;padding:0 4px" aria-label="Dismiss">×</button>`;
    bar.querySelector("button")?.addEventListener("click", () => {
     try { localStorage.setItem(DISMISS_KEY, bannerId); } catch {}
     bar.remove();
    });
   }
  } else if (bar) {
   bar.remove();
  }
 }

 async function syncRemote() {
  try {
   const cached = localStorage.getItem(CACHE_KEY);
   if (cached) applyConfig(JSON.parse(cached));
  } catch {}
  const fresh = await window.TraceLabAPI?.getRemoteConfig?.();
  if (fresh) {
   try { localStorage.setItem(CACHE_KEY, JSON.stringify(fresh)); } catch {}
   applyConfig(fresh);
   window.dispatchEvent(new CustomEvent("tracelab:remote-config-updated", { detail: fresh }));
  }
 }

 if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", syncRemote);
 } else {
  syncRemote();
 }
 window.addEventListener("focus", syncRemote);
})();
