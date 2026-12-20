"use client";

import React, { useState, useEffect, useMemo, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Feather,
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  Sparkles,
  AlertCircle,
  Loader2,
  BookOpen,
  KeyRound,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { getSafeRedirectUrl } from "@/lib/utils/redirect";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextUrl = useMemo(
    () => getSafeRedirectUrl(searchParams.get("next")),
    [searchParams]
  );

  const {
    user,
    loginWithEmail,
    loading: authLoading,
  } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [capsLockOn, setCapsLockOn] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(() =>
    searchParams.get("error") === "auth_callback_failed"
      ? "Unable to complete sign-in. Please try again."
      : null
  );

  const isBusy = isSubmitting;

  // Redirect smoothly if already logged in
  useEffect(() => {
    if (user && !authLoading) {
      router.replace(nextUrl);
    }
  }, [user, authLoading, router, nextUrl]);

  const handleKeyEvent = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.getModifierState) {
      setCapsLockOn(e.getModifierState("CapsLock"));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isBusy) return;
    setErrorMessage(null);

    const cleanEmail = email.trim();

    if (!cleanEmail || !password) {
      setErrorMessage("Please share both your email and password to enter.");
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await loginWithEmail(cleanEmail, password);

      if (!result.success) {
        setErrorMessage(
          result.error || "Unable to sign in. Please check your credentials."
        );
      } else {
        router.replace(nextUrl);
      }
    } catch {
      setErrorMessage(
        "A quiet hiccup occurred. Please check your connection and try again."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const inputBaseClasses =
    "w-full py-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/40 text-sm text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-sage)]/30 focus:border-[var(--accent-sage)] focus:bg-[var(--bg-card)] transition-all duration-200 disabled:opacity-60";

  return (
    <div className="w-full max-w-md mx-auto">
      {/* Sanctuary Header */}
      <div className="text-center mb-8">
        <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-[var(--accent-sage-subtle)] border border-[var(--border-subtle)] text-[var(--accent-sage)] shadow-xs mb-4 transition-transform duration-300 hover:scale-105">
          <Feather className="w-7 h-7" />
        </div>
        <h1 className="font-serif text-3xl font-semibold tracking-tight text-[var(--text-primary)]">
          Welcome back
        </h1>
        <p className="mt-2 text-sm text-[var(--text-secondary)] font-sans leading-relaxed">
          Step back into your quiet sanctuary for slow reading &amp; mindful
          thoughts.
        </p>
      </div>

      {/* Main Card */}
      <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-card)]/90 backdrop-blur-md p-6 sm:p-8 shadow-sm">
        {/* Error Alert */}
        {errorMessage && (
          <div
            role="alert"
            aria-live="assertive"
            className="mb-6 flex items-start gap-3 rounded-2xl bg-[var(--accent-terracotta-subtle)] p-3.5 text-xs text-[var(--text-primary)] border border-[var(--accent-terracotta)]/25 animate-in fade-in slide-in-from-top-1 duration-200"
          >
            <AlertCircle className="w-4 h-4 text-[var(--accent-terracotta)] shrink-0 mt-0.5" />
            <p className="leading-relaxed">{errorMessage}</p>
          </div>
        )}

        {/* Email & Password Form */}
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div>
            <label
              htmlFor="email"
              className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)] mb-1.5"
            >
              Email Address
            </label>
            <div className="relative">
              <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-muted)] pointer-events-none" />
              <input
                id="email"
                type="email"
                autoComplete="email"
                required
                disabled={isBusy}
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (errorMessage) setErrorMessage(null);
                }}
                placeholder="your.story@soulnest.com"
                className={`${inputBaseClasses} pl-10 pr-4`}
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="password"
                className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]"
              >
                Password
              </label>
              <Link
                href={
                  email.trim()
                    ? `/forgot-password?email=${encodeURIComponent(email.trim())}`
                    : "/forgot-password"
                }
                className="text-[11px] text-[var(--text-muted)] hover:text-[var(--accent-sage)] transition-colors font-serif italic"
              >
                Forgot your key?
              </Link>
            </div>
            <div className="relative">
              <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-muted)] pointer-events-none" />
              <input
                id="password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                required
                disabled={isBusy}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (errorMessage) setErrorMessage(null);
                }}
                onKeyUp={handleKeyEvent}
                onKeyDown={handleKeyEvent}
                onBlur={() => setCapsLockOn(false)}
                placeholder="••••••••••••"
                className={`${inputBaseClasses} pl-10 pr-10`}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-sage)]/30 transition-colors cursor-pointer"
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </button>
            </div>

            {/* Subtle Caps Lock Indicator */}
            {capsLockOn && (
              <p
                aria-live="polite"
                className="mt-1.5 text-[11px] text-[var(--accent-terracotta)] flex items-center gap-1"
              >
                <KeyRound className="w-3 h-3" />
                <span>Caps Lock is on</span>
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={isBusy}
            className="w-full mt-2 inline-flex items-center justify-center gap-2 py-3 px-5 rounded-xl bg-[var(--accent-sage)] text-white hover:bg-[var(--accent-sage-hover)] active:scale-[0.99] text-sm font-semibold shadow-xs transition-all duration-200 hover:shadow-sm cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Opening your nest...</span>
              </>
            ) : (
              <>
                <span>Enter Sanctuary</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>

        {/* Footer Link to Register */}
        <div className="mt-8 pt-6 border-t border-[var(--border-subtle)] text-center">
          <p className="text-xs text-[var(--text-secondary)]">
            New to this gentle space?{" "}
            <Link
              href={
                nextUrl !== "/"
                  ? `/register?next=${encodeURIComponent(nextUrl)}`
                  : "/register"
              }
              className="font-medium text-[var(--accent-sage)] hover:underline underline-offset-4 inline-flex items-center gap-1"
            >
              <span>Plant your seeds</span>
              <Sparkles className="w-3 h-3 text-[var(--accent-amber)]" />
            </Link>
          </p>
        </div>
      </div>

      {/* Gentle Poetic Footer Note */}
      <div className="mt-6 flex items-center justify-center gap-2 text-xs text-[var(--text-muted)] font-serif italic text-center">
        <BookOpen className="w-3.5 h-3.5 text-[var(--accent-terracotta)] shrink-0" />
        <span>
          &ldquo;Words are the quiet chambers of the human spirit.&rdquo;
        </span>
      </div>
    </div>
  );
}

function LoginSkeleton() {
  return (
    <div className="w-full max-w-md mx-auto animate-pulse">
      <div className="flex flex-col items-center mb-8">
        <div className="w-14 h-14 rounded-2xl bg-[var(--bg-secondary)] mb-4" />
        <div className="h-7 w-40 rounded-lg bg-[var(--bg-secondary)] mb-2" />
        <div className="h-4 w-64 rounded-lg bg-[var(--bg-secondary)]" />
      </div>
      <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-card)]/60 p-6 sm:p-8 space-y-5">
        <div className="h-10 w-full rounded-xl bg-[var(--bg-secondary)]" />
        <div className="h-4 w-full rounded bg-[var(--bg-secondary)]" />
        <div className="space-y-4">
          <div className="h-14 w-full rounded-xl bg-[var(--bg-secondary)]" />
          <div className="h-14 w-full rounded-xl bg-[var(--bg-secondary)]" />
        </div>
        <div className="h-11 w-full rounded-xl bg-[var(--bg-secondary)]" />
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <main className="flex-1 flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8 bg-radial from-[var(--bg-secondary)]/50 via-[var(--bg-primary)] to-[var(--bg-primary)]">
      <Suspense fallback={<LoginSkeleton />}>
        <LoginForm />
      </Suspense>
    </main>
  );
}