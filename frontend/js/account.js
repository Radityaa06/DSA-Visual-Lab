(() => {
 "use strict";
 const $ = (id) => document.getElementById(id);
 const PREF = "tracelab-account-preferences-v1";
 const defaults = { theme: "system", reduceMotion: false, focusPreset: 25 };
 const client = window.TraceLabAPI?.getSupabase?.() || window.supabase?.createClient(
  "https://lwzujhuudtdjhccqgtik.supabase.co",
  "sb_publishable_lweMy-MyUON0v-Yo36lZ3A_1vWFXYdy",
  { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } }
 );
 let user = null, prefs = { ...defaults };
 try { prefs = { ...defaults, ...JSON.parse(localStorage.getItem(PREF) || "{}") }; } catch {}
 function msg(message, isError = false) {
  const el = $("accountFeedback");
  if (!el) return;
  el.textContent = message;
  el.className = "tl-account-feedback" + (isError ? " is-error" : "");
  el.hidden = false;
 }
 function savePrefs() { try { localStorage.setItem(PREF, JSON.stringify(prefs)); } catch {} }
 function applyTheme(value) {
  const systemDark = window.matchMedia?.("(prefers-color-scheme: dark)").matches;
  const resolved = value === "system" ? (systemDark ? "dark" : "light") : value;
  document.documentElement.dataset.theme = resolved;
  document.body.dataset.theme = resolved;
  try { localStorage.setItem("dsa-visual-lab-theme", resolved); } catch {}
 }
 function applyPrefs() {
  $("themePreference").value = ["system","light","dark"].includes(prefs.theme) ? prefs.theme : "system";
  $("reduceMotion").checked = !!prefs.reduceMotion;
  $("focusPreset").value = String(prefs.focusPreset || 25);
  applyTheme(prefs.theme);
  document.documentElement.dataset.reduceMotion = String(!!prefs.reduceMotion);
 }
 function providerList() {
  return [...new Set([...(user?.app_metadata?.providers || []), user?.app_metadata?.provider].filter(Boolean))];
 }
 function isEmailAccount() { return providerList().includes("email"); }
 function renderProfile() {
  const name = user.user_metadata?.full_name || user.user_metadata?.name || user.email?.split("@")[0] || "TraceLab member";
  $("profileName").textContent = name;
  $("profileEmail").textContent = user.email || "";
  $("profileAvatar").textContent = name[0]?.toUpperCase() || "T";
  $("displayName").value = name;
  $("accountEmail").value = user.email || "";
  $("providerTags").innerHTML = (providerList().length ? providerList() : ["email"])
   .map(p => "<span>" + String(p).replace(/[<>]/g, "") + "</span>").join("");
  const emailBased = isEmailAccount();
  $("currentPasswordField").hidden = !emailBased;
  $("passwordHelp").textContent = emailBased
   ? "Verify your current email/password credential before changing it."
   : "This account uses " + (providerList().join(" and ") || "a social provider") + ". You can add an email/password credential without entering a current password.";
  checkAdminCard();
 }
 async function checkAdminCard() {
  const card = $("adminAccessCard");
  if (!card || !client) return;
  try {
   const { data } = await client.auth.getSession();
   const token = data?.session?.access_token;
   if (!token) { card.hidden = true; return; }
   const res = await fetch("https://tracelab.jyothiradithya6675.workers.dev/api/v1/me", {
    headers: { authorization: "Bearer " + token, accept: "application/json" }
   });
   if (!res.ok) { card.hidden = true; return; }
   const result = await res.json();
   const role = result?.profile?.role;
   card.hidden = !role || role === "student";
   if (!card.hidden) $("adminRoleLabel").textContent = "Role: " + String(role).replace(/_/g, " ") + " — manage courses, notes, users and platform settings.";
  } catch { card.hidden = true; }
 }
 function showGuest() {
  $("guestPanel").hidden = false;
  $("memberSettings").hidden = true;
  $("accountStatus").querySelector("span").textContent = "Guest session";
  $("accountStatus").querySelector("i").style.background = "#94a3b8";
 }
 function showMember() {
  $("guestPanel").hidden = true;
  $("memberSettings").hidden = false;
  $("accountStatus").querySelector("span").textContent = "Signed in";
  $("accountStatus").querySelector("i").style.background = "#10b981";
  renderProfile();
 }
 function setProfileEditor(open) {
  $("profileForm").hidden = !open;
  $("editProfileBtn").setAttribute("aria-expanded", String(open));
  $("editProfileBtn").textContent = open ? "Close editor" : "Edit profile";
  if (open) $("displayName").focus();
 }
 async function init() {
  applyPrefs();
  if (!client) { showGuest(); $("accountStatus").querySelector("span").textContent = "Authentication unavailable"; return; }
  try {
   const { data, error } = await client.auth.getSession();
   if (error) throw error;
   user = data.session?.user || null;
  } catch (error) { msg(error.message || "Could not read the sign-in session.", true); }
  if (!user) { showGuest(); return; }
  showMember();
  client.auth.onAuthStateChange((event, session) => {
   user = session?.user || null;
   if (!user) location.replace("login.html");
   else showMember();
  });
 }
 $("editProfileBtn").addEventListener("click", () => setProfileEditor($("profileForm").hidden));
 $("cancelProfileEdit").addEventListener("click", () => setProfileEditor(false));
 $("profileForm").addEventListener("submit", async event => {
  event.preventDefault();
  const name = $("displayName").value.trim(), button = event.submitter;
  if (!name) { msg("Enter a display name.", true); return; }
  button.disabled = true;
  try {
   const { data, error } = await client.auth.updateUser({ data: { full_name: name } });
   if (error) throw error;
   user = data.user;
   renderProfile();
   setProfileEditor(false);
   msg("Profile updated.");
  } catch (error) { msg(error.message || "Profile update failed.", true); }
  finally { button.disabled = false; }
 });
 $("passwordForm").addEventListener("submit", async event => {
  event.preventDefault();
  const current = $("currentPassword").value;
  const next = $("newPassword").value;
  const confirm = $("confirmNewPassword").value;
  const button = event.submitter;
  if (next.length < 8) { msg("Use a password with at least 8 characters.", true); return; }
  if (next !== confirm) { msg("New passwords do not match.", true); return; }
  button.disabled = true;
  try {
   if (isEmailAccount()) {
    if (!current) throw Error("Enter your current password.");
    const { error } = await client.auth.signInWithPassword({ email: user.email, password: current });
    if (error) throw Error("Current password is incorrect.");
   }
   const { error } = await client.auth.updateUser({ password: next });
   if (error) throw error;
   event.target.reset();
   msg("Password updated successfully.");
  } catch (error) { msg(error.message || "Password update failed.", true); }
  finally { button.disabled = false; }
 });
 $("themePreference").addEventListener("change", event => {
  prefs.theme = event.target.value;
  savePrefs(); applyTheme(prefs.theme); msg("Theme preference saved on this device.");
 });
 $("reduceMotion").addEventListener("change", event => {
  prefs.reduceMotion = event.target.checked;
  savePrefs();
  document.documentElement.dataset.reduceMotion = String(prefs.reduceMotion);
  msg("Motion preference saved.");
 });
 $("focusPreset").addEventListener("change", event => {
  prefs.focusPreset = Number(event.target.value) || 25;
  savePrefs();
  try { localStorage.setItem("tracelab-focus-preset", String(prefs.focusPreset)); } catch {}
  msg("Focus timer preference saved.");
 });
 $("signOutBtn").addEventListener("click", async () => {
  try {
   const { error } = await client.auth.signOut();
   if (error) throw error;
   location.replace("login.html");
  } catch (error) { msg(error.message || "Sign out failed.", true); }
 });
 $("exportPrefs").addEventListener("click", () => {
  const data = {
   exportedAt: new Date().toISOString(),
   profile: { email: user?.email || "", displayName: user?.user_metadata?.full_name || "" },
   preferences: prefs,
   scope: "Profile metadata and this browser's preferences only; excludes credentials and learning progress."
  };
  const url = window.URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url; link.download = "tracelab-account-export.json"; link.click();
  window.URL.revokeObjectURL(url);
  msg("Export contains profile metadata and local preferences only.");
 });
 $("clearPrefs").addEventListener("click", () => {
  if (!confirm("Reset this browser's TraceLab preferences?")) return;
  prefs = { ...defaults }; savePrefs();
  try { localStorage.removeItem("tracelab-focus-preset"); } catch {}
  applyPrefs(); msg("Local preferences reset.");
 });
 document.querySelectorAll("[data-scroll]").forEach(button => button.addEventListener("click", () => $(button.dataset.scroll)?.scrollIntoView({ behavior: "smooth", block: "center" })));
 window.matchMedia?.("(prefers-color-scheme: dark)").addEventListener?.("change", () => { if (prefs.theme === "system") applyTheme("system"); });
 init();
})();