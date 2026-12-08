"use client";

import { useAuth } from "@/features/auth/AuthProvider";
import { isSupabaseConfigured } from "@/lib/supabase";
import { WordMark } from "@/components/common/Logo";
import { ThemeToggle } from "@/components/common/ThemeToggle";
import { useRouter } from "next/navigation";
import { useState, useEffect } from "react";
import Link from "next/link";
import { Eye, EyeOff } from "lucide-react";

export default function Login() {
  const { status, signIn } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (status === 'ready' || status === 'inactive' || status === 'profile_error') {
      router.replace('/');
    }
  }, [status, router]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    const message = await signIn(email, password);
    setBusy(false);
    if (message) setError(message);
  }

  return (
    <div className="flex min-h-screen flex-col">
      <div className="flex justify-end p-4"><ThemeToggle /></div>

      <main className="flex flex-1 flex-col items-center justify-center px-4 pb-16">
        <WordMark className="mb-2 h-10 sm:h-14" />
        <p className="mb-10 text-sm text-muted">Design to Dev Agency</p>

        <div className="w-full max-w-sm border-2 border-ink bg-surface p-6 shadow-pixel sm:p-8">
          <h1 className="mb-1 text-xl">Team dashboard</h1>
          <p className="mb-6 text-sm text-muted">Sign in to your Renon team account.</p>

          {!isSupabaseConfigured && (
            <p role="alert" className="mb-4 border-2 border-danger p-3 text-sm text-danger">
              The site is not connected to Supabase yet. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.
            </p>
          )}

          <form onSubmit={onSubmit} className="space-y-4" noValidate={false}>
            <div>
              <label htmlFor="email" className="mb-1.5 block text-sm font-medium">Email</label>
              <input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="field" />
            </div>
            <div>
              <label htmlFor="password" className="mb-1.5 block text-sm font-medium">Password</label>
              <div className="relative">
                <input id="password" type={showPassword ? "text" : "password"} autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} className="field pr-10" />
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

            {error && <p role="alert" className="border-2 border-danger p-3 text-sm text-danger">{error}</p>}

            <button type="submit" disabled={busy || !isSupabaseConfigured} className="btn-primary w-full">
              {busy ? 'Signing in…' : 'Sign in'}
            </button>
          </form>

          <p className="mt-4 text-xs text-center">
            Don&apos;t have an account?{" "}
            <Link href="/signup" className="font-medium text-primary hover:underline">Create one</Link>
          </p>
          <p className="mt-2 text-xs text-muted">
            Forgot your password or need help? Ask the team coordinator.
          </p>
        </div>
      </main>

      <div aria-hidden className="flex h-10 items-end">
        <div className="h-10 w-[22%] bg-info" /><div className="h-7 w-[14%] bg-ink" /><div className="h-5 flex-1 bg-accent" />
      </div>
    </div>
  );
}
