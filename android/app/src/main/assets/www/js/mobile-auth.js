(() => {
  "use strict";

  const SUPABASE_URL = "https://lwzujhuudtdjhccqgtik.supabase.co";
  const SUPABASE_KEY = "sb_publishable_lweMy-MyUON0v-Yo36lZ3A_1vWFXYdy";
  const status = document.getElementById("authStatus");
  const buttons = ["googleSignIn", "githubSignIn"]
    .map((id) => document.getElementById(id))
    .filter((button) => button instanceof HTMLButtonElement);
  const signedInNotice = document.getElementById("signedInNotice");
  const signOutButton = document.getElementById("signOutButton");
  const client = window.supabase?.createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      flowType: "pkce",
    },
  });

  function showMessage(message, isError = false) {
    if (!status) return;
    status.textContent = message;
    status.dataset.error = String(isError);
  }

  function updateSession(session) {
    const signedIn = Boolean(session);
    for (const button of buttons) button.hidden = signedIn;
    if (signedInNotice) signedInNotice.hidden = !signedIn;
    if (signOutButton instanceof HTMLButtonElement) signOutButton.hidden = !signedIn;
    document.querySelectorAll("#androidSignInBtn, .tl-mtop-auth").forEach((link) => {
      link.textContent = signedIn ? "Account" : "Sign in";
      link.setAttribute("aria-label", signedIn ? "Account is signed in" : "Sign in to TraceLab");
    });
  }

  async function completeOAuthCallback(callbackUrl) {
    const callback = new URL(callbackUrl);
    if (
      callback.protocol !== "tracelab:" ||
      callback.hostname !== "auth" ||
      callback.pathname !== "/callback"
    ) {
      return false;
    }

    const providerError =
      callback.searchParams.get("error_description") ||
      callback.searchParams.get("error");
    if (providerError) throw new Error(providerError);

    const code = callback.searchParams.get("code");
    if (!code) throw new Error("The sign-in callback did not contain an authorization code.");
    if (!client) throw new Error("Sign-in could not initialize. Check your connection and retry.");

    const { error } = await client.auth.exchangeCodeForSession(code);
    if (error) throw error;

    if (location.pathname.endsWith("/login.html")) location.replace("index.html");
    return true;
  }

  window.__tracelabHandleOAuthCallback = (callbackUrl) => {
    try {
      const callback = new URL(callbackUrl);
      if (
        callback.protocol !== "tracelab:" ||
        callback.hostname !== "auth" ||
        callback.pathname !== "/callback"
      ) {
        return false;
      }

      void completeOAuthCallback(callbackUrl).catch((error) => {
        showMessage(error instanceof Error ? error.message : "Sign-in could not be completed.", true);
      });
      return true;
    } catch (error) {
      showMessage(error instanceof Error ? error.message : "Sign-in could not be completed.", true);
      return true;
    }
  };

  window.addEventListener("tracelab:oauth-error", (event) => {
    showMessage(event.detail?.message || "Sign-in could not be completed.", true);
  });

  if (client) {
    client.auth.onAuthStateChange((_event, session) => updateSession(session));
    void client.auth.getSession().then(({ data, error }) => {
      if (error) throw error;
      updateSession(data.session);
    }).catch((error) => {
      showMessage(error instanceof Error ? error.message : "Could not read the saved sign-in session.", true);
    });
  } else {
    showMessage("Sign-in could not initialize. Check your connection and retry.", true);
  }

  if (signOutButton instanceof HTMLButtonElement) {
    signOutButton.addEventListener("click", async () => {
      if (!client) return;
      signOutButton.disabled = true;
      try {
        const { error } = await client.auth.signOut();
        if (error) throw error;
        showMessage("You have been signed out.");
      } catch (error) {
        showMessage(error instanceof Error ? error.message : "Sign-out failed.", true);
      } finally {
        signOutButton.disabled = false;
      }
    });
  }

  async function startSignIn(provider, button) {
    if (!client) {
      showMessage("Sign-in could not initialize. Check your connection and retry.", true);
      return;
    }

    button.disabled = true;
    showMessage("Connecting to " + (provider === "google" ? "Google" : "GitHub") + "...");
    try {
      const redirectTo = window.TraceLabAndroid?.isStandaloneApp?.()
        ? "tracelab://auth/callback"
        : new URL("index.html", window.location.href).toString();
      const { error } = await client.auth.signInWithOAuth({
        provider,
        options: { redirectTo },
      });
      if (error) throw error;
    } catch (error) {
      showMessage(error instanceof Error ? error.message : "Sign-in could not be started.", true);
      button.disabled = false;
    }
  }

  const googleButton = document.getElementById("googleSignIn");
  const githubButton = document.getElementById("githubSignIn");
  if (googleButton instanceof HTMLButtonElement) {
    googleButton.addEventListener("click", () => void startSignIn("google", googleButton));
  }
  if (githubButton instanceof HTMLButtonElement) {
    githubButton.addEventListener("click", () => void startSignIn("github", githubButton));
  }
})();
