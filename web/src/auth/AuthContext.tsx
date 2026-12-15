import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  createClient,
  type Session,
  type SupabaseClient,
  type User,
} from "@supabase/supabase-js";
import {
  fetchMyLearningState,
  fetchMyProfile,
  saveMyLearningState,
  type AccountProfile,
  type LearningState,
  type LearningStatePatch,
} from "../api/account";

const supabaseUrl =
  import.meta.env.VITE_SUPABASE_URL?.trim() ||
  "https://lwzujhuudtdjhccqgtik.supabase.co";
const supabaseKey =
  import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() ||
  "sb_publishable_lweMy-MyUON0v-Yo36lZ3A_1vWFXYdy";
const authRedirectUrl = "https://tracelab.jyothiradithya6675.workers.dev/";
const configurationMessage =
  !supabaseUrl || !supabaseKey
    ? "Sign-in is not configured for this site. Contact an administrator."
    : "";

let supabase: SupabaseClient | null = null;
let resolvedConfigurationMessage = configurationMessage;
if (!configurationMessage) {
  try {
    const parsedUrl = new URL(supabaseUrl);
    if (parsedUrl.protocol !== "https:" && parsedUrl.protocol !== "http:") {
      throw new Error("Unsupported Supabase URL scheme.");
    }
    supabase = createClient(supabaseUrl, supabaseKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        flowType: "pkce",
      },
    });
  } catch {
    resolvedConfigurationMessage = "Sign-in setup is invalid. Contact an administrator.";
  }
}

interface AuthContextValue {
  configured: boolean;
  configurationMessage: string;
  session: Session | null;
  user: User | null;
  profile: AccountProfile | null;
  learningState: LearningState | null;
  loading: boolean;
  error: string | null;
  signIn(email: string, password: string): Promise<void>;
  signUp(email: string, password: string, fullName: string): Promise<boolean>;
  signInWithGoogle(): Promise<void>;
  signInWithGitHub(): Promise<void>;
  signOut(): Promise<void>;
  refreshAccount(): Promise<void>;
  syncLearningState(patch: LearningStatePatch): Promise<LearningState>;
  clearError(): void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Authentication request failed.";
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<AccountProfile | null>(null);
  const [learningState, setLearningState] = useState<LearningState | null>(null);
  const [loading, setLoading] = useState(Boolean(supabase));
  const [error, setError] = useState<string | null>(null);
  const requestId = useRef(0);
  const clearError = useCallback(() => setError(null), []);

  const hydrateSession = useCallback(async (nextSession: Session | null) => {
    const currentRequestId = ++requestId.current;
    setSession(nextSession);
    setError(null);
    if (!nextSession) {
      setProfile(null);
      setLearningState(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const [nextProfile, nextLearningState] = await Promise.all([
        fetchMyProfile(nextSession.access_token),
        fetchMyLearningState(nextSession.access_token),
      ]);
      if (requestId.current !== currentRequestId) return;
      setProfile(nextProfile);
      setLearningState(nextLearningState);
    } catch (cause) {
      if (requestId.current !== currentRequestId) return;
      setProfile(null);
      setLearningState(null);
      setError(errorMessage(cause));
    } finally {
      if (requestId.current === currentRequestId) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      void hydrateSession(nextSession);
    });
    return () => {
      requestId.current += 1;
      subscription.unsubscribe();
    };
  }, [hydrateSession]);

  const requireClient = useCallback(() => {
    if (!supabase) throw new Error(resolvedConfigurationMessage || "Supabase authentication is unavailable.");
    return supabase;
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    const client = requireClient();
    const { error: authError } = await client.auth.signInWithPassword({ email, password });
    if (authError) throw authError;
  }, [requireClient]);

  const signUp = useCallback(async (email: string, password: string, fullName: string) => {
    const client = requireClient();
    const { data, error: authError } = await client.auth.signUp({
      email,
      password,
      options: {
        data: { full_name: fullName },
        emailRedirectTo: authRedirectUrl,
      },
    });
    if (authError) throw authError;
    return !data.session;
  }, [requireClient]);

  const signInWithGoogle = useCallback(async () => {
    const client = requireClient();
    const { error: authError } = await client.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: authRedirectUrl },
    });
    if (authError) throw authError;
  }, [requireClient]);

  const signInWithGitHub = useCallback(async () => {
    const client = requireClient();
    const { error: authError } = await client.auth.signInWithOAuth({
      provider: "github",
      options: { redirectTo: authRedirectUrl },
    });
    if (authError) throw authError;
  }, [requireClient]);

  const signOut = useCallback(async () => {
    const client = requireClient();
    const { error: authError } = await client.auth.signOut();
    if (authError) throw authError;
  }, [requireClient]);

  const refreshAccount = useCallback(async () => {
    if (session) await hydrateSession(session);
  }, [hydrateSession, session]);

  const syncLearningState = useCallback(async (patch: LearningStatePatch) => {
    if (!session) throw new Error("Sign in to sync learning progress.");
    const nextState = await saveMyLearningState(session.access_token, patch);
    setLearningState(nextState);
    return nextState;
  }, [session]);

  const value = useMemo<AuthContextValue>(() => ({
    configured: Boolean(supabase),
    configurationMessage: resolvedConfigurationMessage,
    session,
    user: session?.user || null,
    profile,
    learningState,
    loading,
    error,
    signIn,
    signUp,
    signInWithGoogle,
    signInWithGitHub,
    signOut,
    refreshAccount,
    syncLearningState,
    clearError,
  }), [
    session,
    profile,
    learningState,
    loading,
    error,
    signIn,
    signUp,
    signInWithGoogle,
    signInWithGitHub,
    signOut,
    refreshAccount,
    syncLearningState,
    clearError,
  ]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider.");
  return context;
}
