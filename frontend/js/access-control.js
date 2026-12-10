(() => {
 "use strict";
 const client = window.__tracelabSupabaseClient || window.TraceLabAPI?.client || null;
 let signedIn = false;
 let currentUser = null;

 function displayNameFor(user) {
  if (!user) return "";
  const raw = user.user_metadata?.full_name || user.user_metadata?.name || user.email?.split("@")[0] || "Account";
  return String(raw).trim().split(/\s+/)[0].slice(0, 18);
 }

 function syncAccountButtons() {
  const btn = document.getElementById("accountBtn");
  const mobileLink = document.querySelector(".tl-mobile-account-link");
  if (btn) {
   const labelSpan = btn.querySelector("span");
   btn.classList.toggle("is-signed-in", signedIn);
   if (labelSpan) {
    labelSpan.textContent = signedIn ? displayNameFor(currentUser) + " · Synced" : "Sign in · Sync";
   }
   btn.title = signedIn
    ? "Signed in (" + (currentUser?.email || "Cloudflare D1 synced") + ") — manage account"
    : "Optional free sign-in to sync your progress across devices";
  }
  if (mobileLink) {
   const sm = mobileLink.querySelector("small");
   mobileLink.classList.toggle("is-signed-in", signedIn);
   if (sm) sm.textContent = signedIn ? "Synced" : "Sign in";
  }
 }

 async function init() {
  if (client) {
   try {
    const { data } = await client.auth.getSession();
    currentUser = data.session?.user || null;
    signedIn = !!currentUser;
    client.auth.onAuthStateChange((_event, session) => {
     currentUser = session?.user || null;
     signedIn = !!currentUser;
     syncAccountButtons();
    });
   } catch (_e) {}
  }
  syncAccountButtons();
 }

 window.addEventListener("tracelab:auth-change", (ev) => {
  signedIn = !!ev.detail?.signedIn;
  currentUser = ev.detail?.user || null;
  syncAccountButtons();
 });

 init();
 window.TraceLabAccess = {
  isSignedIn: () => signedIn,
  isOpenAccess: () => true,
  showUpgrade: () => {
   location.href = "account.html";
  },
 };
})();
