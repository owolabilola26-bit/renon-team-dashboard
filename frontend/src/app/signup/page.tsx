"use client";

import { useState } from "react";
import Link from "next/link";
import { WordMark } from "@/components/common/Logo";
import { ThemeToggle } from "@/components/common/ThemeToggle";
import { signup, type SignupResult } from "@/services/signupService";
import { isSupabaseConfigured } from "@/lib/supabase";
import { Eye, EyeOff } from "lucide-react";

export default function Signup() {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [registered, setRegistered] = useState(false);

  function validate(): string | null {
    if (!fullName.trim()) return "Please enter your full name.";
    if (!email.trim()) return "Please enter your email address.";
    const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRe.test(email.trim())) return "Please enter a valid email address.";
    if (password.length < 8) return "Password must be at least 8 characters.";
    if (password !== confirmPassword) return "Passwords do not match.";
    return null;
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const validationError = validate();
    if (validationError) {
      setError(validationError);
      return;
    }

    setBusy(true);
    const result: SignupResult = await signup({
      fullName,
      email,
      password,
    });
    setBusy(false);

    if (result.error) {
      setError(result.error);
      return;
    }

    setRegistered(true);
  }

  if (registered) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-background p-4">
        <div className="max-w-sm space-y-6 p-6 border-2 border-ink bg-surface shadow-pixel">
          <WordMark className="h-10 mx-auto" />
          <h1 className="text-2xl font-bold text-center">Account created</h1>
          <p className="text-sm text-muted text-center">
            Check your email to confirm your address. After that, the team coordinator will approve your account.
          </p>
          <Link href="/login" className="btn-primary w-full">
            Go to Sign In
          </Link>
        </div>
        <div aria-hidden className="flex h-10 items-end w-full">
          <div className="h-10 w-[22%] bg-info" /><div className="h-7 w-[14%] bg-ink" /><div className="h-5 flex-1 bg-accent" />
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col">
      <div className="flex justify-end p-4"><ThemeToggle /></div>

      <main className="flex flex-1 flex-col items-center justify-center px-4 pb-16">
        <WordMark className="mb-2 h-10 sm:h-14" />
        <p className="mb-10 text-sm text-muted">Create your Renon team account</p>

        <div className="w-full max-w-sm border-2 border-ink bg-surface p-6 shadow-pixel sm:p-8">
          <h1 className="mb-1 text-xl">Create account</h1>
          <p className="mb-6 text-sm text-muted">Join your team. Your account will be inactive until the coordinator approves it.</p>

          {!isSupabaseConfigured && (
            <p role="alert" className="mb-4 border-2 border-danger p-3 text-sm text-danger">
              The site is not connected to Supabase yet. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.
            </p>
          )}

          <form onSubmit={onSubmit} className="space-y-4" noValidate={false}>
            <div>
              <label htmlFor="full_name" className="mb-1.5 block text-sm font-medium">Full name</label>
              <input
                id="full_name"
                type="text"
                autoComplete="name"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="field"
              />
            </div>
            <div>
              <label htmlFor="email" className="mb-1.5 block text-sm font-medium">Email</label>
              <input
                id="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="field"
              />
            </div>
            <div>
              <label htmlFor="password" className="mb-1.5 block text-sm font-medium">Password</label>
              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="field pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((visible) => !visible)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  aria-pressed={showPassword}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-muted hover:text-ink"
                >
                  {showPassword ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
                </button>
              </div>
            </div>
            <div>
              <label htmlFor="confirm_password" className="mb-1.5 block text-sm font-medium">Confirm password</label>
              <div className="relative">
                <input
                  id="confirm_password"
                  type={showConfirmPassword ? "text" : "password"}
                  autoComplete="new-password"
                  required
                  minLength={8}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="field pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword((visible) => !visible)}
                  aria-label={showConfirmPassword ? "Hide confirm password" : "Show confirm password"}
                  aria-pressed={showConfirmPassword}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-muted hover:text-ink"
                >
                  {showConfirmPassword ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
                </button>
              </div>
            </div>

            {error && <p role="alert" className="border-2 border-danger p-3 text-sm text-danger">{error}</p>}

            <button type="submit" disabled={busy || !isSupabaseConfigured} className="btn-primary w-full">
              {busy ? "Creating account…" : "Create account"}
            </button>
          </form>

          <p className="mt-6 text-xs text-muted">
            Already have an account?{" "}
            <Link href="/login" className="font-medium text-primary hover:underline">
              Sign in
            </Link>
          </p>
        </div>
      </main>

      <div aria-hidden className="flex h-10 items-end w-full">
        <div className="h-10 w-[22%] bg-info" /><div className="h-7 w-[14%] bg-ink" /><div className="h-5 flex-1 bg-accent" />
      </div>
    </div>
  );
}
