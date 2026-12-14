(() => {
 "use strict";
 const SUPABASE_URL = "https://lwzujhuudtdjhccqgtik.supabase.co";
 const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_lweMy-MyUON0v-Yo36lZ3A_1vWFXYdy";
 const $ = (id) => document.getElementById(id);
 const client = window.supabase?.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: "pkce" }
 });
 if (!client) {
  showMessage("The authentication library did not load. Refresh this page and try again.", "error");
  return;
 }
 let mode = "signin";
 let recoveryMode = false;
 const CANONICAL_ORIGIN = "https://tracelab.jyothiradithya6675.workers.dev";
 const redirectUrl = () => {
  try {
   const next = new URLSearchParams(window.location.search).get("next") || "";
   if (next && /^[a-zA-Z0-9_./-]+$/.test(next) && !next.startsWith("//") && !next.includes("..")) {
    return new URL(next, CANONICAL_ORIGIN + "/").toString();
   }
  } catch (_e) {}
  return new URL("index.html", CANONICAL_ORIGIN + "/").toString();
 };
 const cleanAuthCallbackUrl = () => {
  try {
   const url = new URL(window.location.href);
   const authKeys = ["code", "state", "access_token", "refresh_token", "expires_in", "expires_at", "token_type", "type", "provider_token", "provider_refresh_token"];
   let changed = false;
   for (const key of authKeys) {
    if (url.searchParams.has(key)) { url.searchParams.delete(key); changed = true; }
   }
   const hash = new URLSearchParams(url.hash.replace(/^#/, ""));
   if ([...authKeys].some((key) => hash.has(key))) { url.hash = ""; changed = true; }
   if (changed) window.history.replaceState(window.history.state, document.title, url.pathname + url.search + url.hash);
  } catch (_e) {}
 };
 function showMessage(message, kind = "") {
  const box = $("authMessage");
  box.textContent = message;
  box.className = "auth-message" + (kind ? " is-" + kind : "");
  box.hidden = false;
 }
 function clearMessage() { $("authMessage").hidden = true; $("authMessage").textContent = ""; }
 function setBusy(busy, label) {
  $("submitAuth").disabled = busy;
  $("googleSignIn").disabled = busy;
  $("githubSignIn").disabled = busy;
  $("submitAuth").querySelector("span").textContent = busy ? label : (mode === "signup" ? "Create account" : recoveryMode ? "Update password" : "Sign in");
 }
 function setMode(next) {
  mode = next;
  recoveryMode = false;
  clearMessage();
  $("signInTab").classList.toggle("is-active", mode === "signin");
  $("signUpTab").classList.toggle("is-active", mode === "signup");
  $("signInTab").setAttribute("aria-selected", String(mode === "signin"));
  $("signUpTab").setAttribute("aria-selected", String(mode === "signup"));
  $("nameField").hidden = mode !== "signup";
  $("confirmField").hidden = mode !== "signup";
  $("signInMeta").hidden = mode !== "signin";
  $("googleSignIn").hidden = false;
  $("authTitle").textContent = mode === "signup" ? "Create your account" : "Welcome back";
  $("authSubtitle").textContent = mode === "signup" ? "Set up your TraceLab learning identity." : "Sign in to continue where you left off.";
  $("submitAuth").querySelector("span").textContent = mode === "signup" ? "Create account" : "Sign in";
  $("password").autocomplete = mode === "signup" ? "new-password" : "current-password";
  $("confirmPassword").required = mode === "signup";
 }
 $("signInTab").addEventListener("click", () => setMode("signin"));
 $("signUpTab").addEventListener("click", () => setMode("signup"));
 $("togglePassword").addEventListener("click", () => {
  const field = $("password");
  const visible = field.type === "password";
  field.type = visible ? "text" : "password";
  $("togglePassword").textContent = visible ? "Hide" : "Show";
  $("togglePassword").setAttribute("aria-label", visible ? "Hide password" : "Show password");
 });
 $("authTheme")?.addEventListener("click", () => {
  const current = document.documentElement.dataset.theme === "dark" ? "dark" : "light";
  const next = current === "dark" ? "light" : "dark";
  document.documentElement.dataset.theme = next;
  document.body.dataset.theme = next;
  document.documentElement.style.colorScheme = next;
  try { localStorage.setItem("dsa-visual-lab-theme", next); } catch (_e) {}
 });
 $("googleSignIn").addEventListener("click", async () => {
  clearMessage(); setBusy(true, "Connecting…");
  try {
   const { error } = await client.auth.signInWithOAuth({ provider: "google", options: { redirectTo: redirectUrl() } });
   if (error) throw error;
  } catch (error) {
   showMessage(error.message || "Google sign-in could not be started.", "error");
   setBusy(false);
  }
 });
 $("githubSignIn").addEventListener("click", async () => {
  clearMessage(); setBusy(true, "Connecting…");
  try {
   const { error } = await client.auth.signInWithOAuth({ provider: "github", options: { redirectTo: redirectUrl() } });
   if (error) throw error;
  } catch (error) {
   showMessage(error.message || "GitHub sign-in could not be started.", "error");
   setBusy(false);
  }
 });
 $("forgotPassword").addEventListener("click", async () => {
  clearMessage();
  const email = $("email").value.trim();
  if (!email) { showMessage("Enter your email address first, then choose Forgot password.", "error"); $("email").focus(); return; }
  $("forgotPassword").disabled = true;
  try {
   const { error } = await client.auth.resetPasswordForEmail(email, { redirectTo: new URL("login.html?recovery=1", window.location.href).toString() });
   if (error) throw error;
   showMessage("If an account exists for that address, a password reset link has been sent.", "success");
  } catch (error) { showMessage(error.message || "Could not send the reset email.", "error"); }
  finally { $("forgotPassword").disabled = false; }
 });
 $("authForm").addEventListener("submit", async (event) => {
  event.preventDefault(); clearMessage();
  const email = $("email").value.trim();
  const password = $("password").value;
  if ((!recoveryMode && !email) || !password) { showMessage(recoveryMode ? "Enter your new password." : "Enter your email address and password.", "error"); return; }
  if (recoveryMode) {
   if (password.length < 8) { showMessage("Use a password with at least 8 characters.", "error"); return; }
   if (password !== $("confirmPassword").value) { showMessage("The passwords do not match.", "error"); return; }
   setBusy(true, "Updating…");
   try {
    const { error } = await client.auth.updateUser({ password });
    if (error) throw error;
    recoveryMode = false; mode = "signin";
    try { window.history.replaceState({}, document.title, window.location.pathname + window.location.search); } catch (_e) {}
    showMessage("Password updated successfully. Opening the requested portal…", "success");
    setTimeout(() => window.location.assign(redirectUrl()), 700);
   } catch (error) { showMessage(error.message || "Could not update your password.", "error"); }
   finally { setBusy(false); }
   return;
  }
  if (mode === "signup") {
   const name = $("fullName").value.trim();
   if (!name) { showMessage("Enter your name to create an account.", "error"); return; }
   if (password.length < 6) { showMessage("Use a password with at least 6 characters.", "error"); return; }
   if (password !== $("confirmPassword").value) { showMessage("The passwords do not match.", "error"); return; }
   setBusy(true, "Creating account…");
   try {
    const { data, error } = await client.auth.signUp({ email, password, options: { data: { full_name: name }, emailRedirectTo: redirectUrl() } });
    if (error) throw error;
    if (data.session) window.location.assign(redirectUrl());
    else showMessage("Account created. Check your inbox to verify your email before signing in.", "success");
   } catch (error) { showMessage(error.message || "Account creation failed.", "error"); }
   finally { setBusy(false); }
  } else {
   setBusy(true, "Signing in…");
   try {
    const { error } = await client.auth.signInWithPassword({ email, password });
    if (error) throw error;
    window.location.assign(redirectUrl());
   } catch (error) { showMessage(error.message || "Sign-in failed.", "error"); }
   finally { setBusy(false); }
  }
 });
 async function init() {
  const params = new URLSearchParams(window.location.search);
  const hashParams = new URLSearchParams((window.location.hash || "").replace(/^#/, ""));
  const recovery = params.get("recovery") === "1" || hashParams.get("type") === "recovery";
  let session = null;
  try {
   const { data, error } = await client.auth.getSession();
   if (error) throw error;
   session = data?.session || null;
   cleanAuthCallbackUrl();
  } catch (_e) {}
  const nextTarget = params.get("next") || "";
  if (/admin/i.test(nextTarget)) {
   const eb = document.querySelector(".auth-eyebrow");
   if (eb) eb.textContent = "SUPER ADMIN STUDIO";
   if ($("authTitle")) $("authTitle").textContent = "Administrator Sign-In";
   if ($("authSubtitle")) $("authSubtitle").textContent = "Sign in with your authorized admin account to enter TraceLab Super Admin Studio.";
  }
  if (params.get("mode") === "signup" && !recovery) setMode("signup");
  if (recovery) {
   recoveryMode = true; mode = "signin";
   $("signInTab").hidden = true; $("signUpTab").hidden = true;
   $("authTitle").textContent = "Choose a new password";
   $("authSubtitle").textContent = "Create a new password for your TraceLab account.";
   $("signInMeta").hidden = true; $("googleSignIn").hidden = true; $("githubSignIn").hidden = true;
   const emailField = $("email")?.closest(".auth-field");
   if (emailField) emailField.hidden = true;
   $("email").required = false;
   $("confirmField").hidden = false;
   $("confirmPassword").required = true;
   $("confirmPassword").value = "";
   $("confirmPassword").autocomplete = "new-password";
   $("confirmPassword").placeholder = "Confirm your new password";
   $("submitAuth").querySelector("span").textContent = "Update password";
   $("password").autocomplete = "new-password";
   $("password").placeholder = "New password";
   showMessage("Enter and confirm your new password below. Do not close this page until the password is updated.", "success");
   return;
  }
  if (session) {
   const target = redirectUrl();
   if (new URL(target).pathname !== window.location.pathname) window.location.replace(target);
  }
 }
 init();
})();