"use client";

import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  useMemo,
  ReactNode,
} from "react";
import type { User as SupabaseUser } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import {
  syncUserWithDb,
  getDbUserProfile,
  checkUsernameAvailability,
} from "@/actions/auth";

export interface DbUserProfile {
  id: string;
  username: string;
  displayName: string;
  email: string;
  bio?: string | null;
  avatarUrl?: string | null;
  interests: string[];
}

interface RegisterParams {
  email: string;
  password: string;
  displayName: string;
  username: string;
}

interface AuthResult {
  success: boolean;
  error?: string;
  needsEmailConfirmation?: boolean;
}

interface AuthContextType {
  user: SupabaseUser | null;
  dbUser: DbUserProfile | null;
  loading: boolean;
  profileError: string | null;
  loginWithEmail: (email: string, password: string) => Promise<AuthResult>;
  registerWithEmail: (params: RegisterParams) => Promise<AuthResult>;
  resetPassword: (email: string) => Promise<AuthResult>;
  updatePassword: (password: string) => Promise<AuthResult>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const supabase = useMemo(() => createClient(), []);
  const [user, setUser] = useState<SupabaseUser | null>(null);
  const [dbUser, setDbUser] = useState<DbUserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [profileError, setProfileError] = useState<string | null>(null);

  const syncProfile = useCallback(async (authUser: SupabaseUser) => {
    setProfileError(null);
    try {
      let profile = await getDbUserProfile();
      if (!profile) {
        const meta = authUser.user_metadata ?? {};
        const syncRes = await syncUserWithDb({
          displayName:
            typeof meta.display_name === "string"
              ? meta.display_name
              : typeof meta.full_name === "string"
                ? meta.full_name
                : null,
          username: typeof meta.username === "string" ? meta.username : null,
        });

        if (syncRes.success) {
          profile = {
            id: syncRes.user.id,
            username: syncRes.user.username,
            displayName: syncRes.user.displayName,
            email: syncRes.user.email,
            bio: syncRes.user.bio,
            avatarUrl: syncRes.user.avatarUrl,
            interests: syncRes.user.interests ?? [],
          };
        } else {
          setProfileError(syncRes.error || "Unable to load your profile.");
        }
      }
      setDbUser(profile);
    } catch (err) {
      console.error("[AuthProvider] Profile sync error:", err);
      setProfileError("Unable to sync your profile right now.");
    }
  }, []);

  const refreshProfile = useCallback(async () => {
    if (user) {
      await syncProfile(user);
    }
  }, [user, syncProfile]);

  useEffect(() => {
    let mounted = true;

    async function initAuth() {
      try {
        const {
          data: { user: currentUser },
        } = await supabase.auth.getUser();

        if (!mounted) return;
        setUser(currentUser);
        if (currentUser) {
          await syncProfile(currentUser);
        } else {
          setDbUser(null);
        }
      } catch (err) {
        console.error("[AuthProvider] Initial auth error:", err);
        if (mounted) {
          setUser(null);
          setDbUser(null);
        }
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    }

    void initAuth();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (!mounted) return;
      const nextUser = session?.user ?? null;
      setUser(nextUser);

      if (!nextUser) {
        setDbUser(null);
        setProfileError(null);
        setLoading(false);
        return;
      }

      if (event === "SIGNED_IN" || event === "USER_UPDATED" || event === "TOKEN_REFRESHED") {
        setTimeout(() => {
          if (mounted) {
            void syncProfile(nextUser).finally(() => {
              if (mounted) setLoading(false);
            });
          }
        }, 0);
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [supabase, syncProfile]);

  const loginWithEmail = async (email: string, password: string): Promise<AuthResult> => {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      return { success: false, error: getFriendlyErrorMessage(error) };
    }

    if (data.user) {
      setUser(data.user);
      await syncProfile(data.user);
    }

    return { success: true };
  };

  const registerWithEmail = async ({
    email,
    password,
    displayName,
    username,
  }: RegisterParams): Promise<AuthResult> => {
    const cleanDisplayName = displayName.trim();
    const cleanUsername = username.trim().toLowerCase();

    const check = await checkUsernameAvailability(cleanUsername);
    if (!check.available) {
      return {
        success: false,
        error: check.message || "That username handle is already claimed in our sanctuary.",
      };
    }

    const emailRedirectTo =
      typeof window !== "undefined" ? `${window.location.origin}/auth/callback` : undefined;

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo,
        data: {
          display_name: cleanDisplayName,
          full_name: cleanDisplayName,
          username: cleanUsername,
        },
      },
    });

    if (error) {
      return { success: false, error: getFriendlyErrorMessage(error) };
    }

    if (!data.session || !data.user) {
      return { success: true, needsEmailConfirmation: true };
    }

    setUser(data.user);

    const syncResult = await syncUserWithDb({
      displayName: cleanDisplayName,
      username: cleanUsername,
    });

    if (syncResult.success) {
      setDbUser({
        id: syncResult.user.id,
        username: syncResult.user.username,
        displayName: syncResult.user.displayName,
        email: syncResult.user.email,
        bio: syncResult.user.bio,
        avatarUrl: syncResult.user.avatarUrl,
        interests: syncResult.user.interests ?? [],
      });
    } else {
      console.warn("[Register] DB sync warning:", syncResult.error);
      setProfileError(syncResult.error || "Profile sync pending.");
    }

    return { success: true };
  };

  const resetPassword = async (email: string): Promise<AuthResult> => {
    const redirectTo =
      typeof window !== "undefined"
        ? `${window.location.origin}/auth/callback?next=${encodeURIComponent("/reset-password")}`
        : undefined;

    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo,
    });

    if (error) {
      return { success: false, error: getFriendlyErrorMessage(error) };
    }

    return { success: true };
  };

  const updatePassword = async (password: string): Promise<AuthResult> => {
    const { error } = await supabase.auth.updateUser({ password });
    if (error) {
      return { success: false, error: getFriendlyErrorMessage(error) };
    }
    return { success: true };
  };

  const logout = async () => {
    try {
      await supabase.auth.signOut();
      setUser(null);
      setDbUser(null);
      setProfileError(null);
    } catch (err) {
      console.error("[AuthProvider] Logout error:", err);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        dbUser,
        loading,
        profileError,
        loginWithEmail,
        registerWithEmail,
        resetPassword,
        updatePassword,
        logout,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}

function getFriendlyErrorMessage(err: unknown): string {
  if (typeof err !== "object" || err === null) {
    return "An unexpected quiet error occurred. Please try again.";
  }

  const code = "code" in err && typeof err.code === "string" ? err.code : "";
  const message =
    "message" in err && typeof err.message === "string" ? err.message : "";
  const lower = message.toLowerCase();

  if (code === "invalid_credentials" || lower.includes("invalid login credentials")) {
    return "We could not find an account matching those credentials. Please check your email and password.";
  }
  if (code === "email_not_confirmed" || lower.includes("email not confirmed")) {
    return "Please confirm your email address via the link we sent to your inbox before signing in.";
  }
  if (code === "user_already_exists" || lower.includes("already registered")) {
    return "An account with this email address already finds its home here. Please sign in instead.";
  }
  if (code === "weak_password" || lower.includes("password should be at least")) {
    return "Your password is too short. Please choose a password with at least 6 characters.";
  }
  if (code === "over_request_rate_limit" || code === "over_email_send_rate_limit") {
    return "Too many attempts from this sanctuary. Please pause for a moment and try again.";
  }
  if (code === "validation_failed" || lower.includes("invalid email")) {
    return "Please enter a valid, peaceful email address.";
  }
  if (lower.includes("failed to fetch") || lower.includes("network")) {
    return "Unable to reach the sanctuary servers. Please check your connection.";
  }

  return message || "Unable to complete request. Please try again.";
}
