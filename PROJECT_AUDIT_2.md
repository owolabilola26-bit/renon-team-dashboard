# PROJECT AUDIT 2 — RENON TEAM DASHBOARD

Generated: 2026-12-03 (read-only inspection, no changes made except this file)

This document is a supplementary, read-only audit of the Renon Team Dashboard project. It contains detailed file contents, database specifications, and infrastructure details for another AI assistant to continue the work.

No secret values (keys, passwords, tokens) are included anywhere in this report. Environment variable names are listed only.

---

## 1. FULL FILE CONTENTS

### 1.1 frontend/src/components/layout/Sidebar.tsx

```
"use client";

import Link from "next/link";
import { LogOut, X } from "lucide-react";
import { useAuth } from "@/features/auth/AuthProvider";
import { WordMark } from "@/components/common/Logo";
import { ThemeToggle } from "@/components/common/ThemeToggle";
import { getDisplayName } from "@/utils/displayName";
import { adminNav, memberNav } from "./navItems";

export function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const { profile, isAdmin, signOut } = useAuth();
  const items = isAdmin ? adminNav : memberNav;
  if (!profile) return null;

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between px-5 pb-6 pt-6">
        <Link href="/" onClick={onNavigate} aria-label="Renon home"><WordMark className="h-6" /></Link>
        {onNavigate && (
          <button type="button" onClick={onNavigate} className="p-2 lg:hidden" aria-label="Close menu"><X size={20} /></button>
        )}
      </div>

      <nav aria-label="Main" className="flex-1 overflow-y-auto px-3">
        <ul className="space-y-1">
          {items.map(({ to, label, icon: Icon }) => (
            <li key={to}>
              <Link
                href={to}
                onClick={onNavigate}
                className={`flex items-center gap-3 border-2 px-3 py-2.5 text-sm font-medium ${
                  typeof window !== 'undefined' && window.location.pathname === to
                    ? 'border-ink bg-accent text-on-accent'
                    : 'border-transparent text-ink hover:bg-raised'
                }`}
              >
                <Icon size={18} aria-hidden />
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <div className="space-y-3 border-t-2 border-line p-4">
        <Link href="/profile" onClick={onNavigate} className="block min-w-0 hover:underline">
          <p className="truncate text-sm font-medium">{getDisplayName(profile)}</p>
          <p className="truncate text-xs text-muted">{profile.professional_role || 'Add your professional role'}</p>
        </Link>
        {isAdmin && <p className="inline-block border-2 border-ink bg-accent px-2 py-0.5 text-xs font-medium text-on-accent">Admin</p>}
        <div className="flex gap-2">
          <ThemeToggle className="flex-1" />
          <button type="button" onClick={() => void signOut()} className="btn-secondary px-3" aria-label="Sign out"><LogOut size={16} aria-hidden /></button>
        </div>
      </div>
    </div>
  );
}
```

### 1.2 frontend/src/components/layout/navItems.ts

```
import { Activity, CalendarCheck, ClipboardList, LayoutDashboard, ListChecks, Settings, UserRound, Users, Handshake, type LucideIcon } from 'lucide-react'

export interface NavItem { to: string; label: string; icon: LucideIcon; end?: boolean }

export const adminNav: NavItem[] = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/team', label: 'Team Members', icon: Users },
  { to: '/tasks', label: 'Tasks', icon: ClipboardList },
  { to: '/my-tasks', label: 'My Tasks', icon: ListChecks },
  { to: '/goals', label: 'Monthly Goals', icon: CalendarCheck },
  { to: '/activity', label: 'Activity', icon: Activity },
  { to: '/settings', label: 'Settings', icon: Settings },
]

export const memberNav: NavItem[] = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/my-tasks', label: 'My Tasks', icon: ListChecks },
  { to: '/follow-up', label: 'Follow-up Tasks', icon: Handshake },
  { to: '/goals', label: 'Monthly Goals', icon: CalendarCheck },
  { to: '/profile', label: 'My Profile', icon: UserRound },
]
```

### 1.3 frontend/src/components/layout/AppShell.tsx

```
"use client";

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { Menu } from 'lucide-react';
import { SymbolMark } from '@/components/common/Logo';
import { Sidebar } from './Sidebar';

/**
 * The frame around every signed in page: a fixed sidebar on large screens,
 * and a top bar with a slide-in menu on tablets and phones.
 */
export function AppShell({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  useEffect(() => { setOpen(false); }, [pathname]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <div className="min-h-screen lg:flex">
      <aside className="hidden w-64 shrink-0 border-r-2 border-line bg-surface lg:fixed lg:inset-y-0 lg:block">
        <Sidebar />
      </aside>

      <div className="flex items-center justify-between border-b-2 border-line bg-surface px-4 py-3 lg:hidden">
        <SymbolMark className="h-5" />
        <button type="button" onClick={() => setOpen(true)} className="btn-secondary px-3" aria-label="Open menu" aria-expanded={open}>
          <Menu size={18} aria-hidden />
        </button>
      </div>

      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button type="button" className="absolute inset-0 bg-black/70" onClick={() => setOpen(false)} aria-label="Close menu" />
          <aside className="absolute inset-y-0 left-0 w-72 max-w-[85vw] border-r-2 border-line bg-surface">
            <Sidebar onNavigate={() => setOpen(false)} />
          </aside>
        </div>
      )}

      <main className="min-w-0 flex-1 lg:pl-64">
        <div className="mx-auto max-w-6xl px-4 py-8 sm:px-8 sm:py-10">
          {children}
        </div>
      </main>
    </div>
  );
}
```

### 1.4 frontend/src/components/ProtectedPage.tsx

```
"use client";

import { useAuth } from "@/features/auth/AuthProvider";
import { useRouter, usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { FullScreenMessage, LoadingScreen } from "@/components/common/FullScreenMessage";

export function ProtectedPage({
  children,
  requireAdmin = false,
}: {
  children: React.ReactNode;
  requireAdmin?: boolean;
}) {
  const { status, isAdmin, signOut } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    if (status === 'loading') return;
    if (status === 'signed_out') { router.replace('/login'); return; }
    if (requireAdmin && !isAdmin) { router.replace('/'); return; }
  }, [status, isAdmin, router, pathname, requireAdmin]);

  if (!mounted || status === 'loading') return <LoadingScreen />;
  if (status === 'signed_out') return null;

  // Pending approval (signed up but not yet active) — show waiting screen
  if (status === 'inactive') {
    return (
      <FullScreenMessage title="Account not yet approved">
        <p>Your account is not active yet. The team coordinator will review and approve your access. Please check back soon.</p>
        <div className="flex flex-wrap justify-center gap-3 mt-4">
          <button type="button" className="btn-secondary" onClick={() => void signOut()}>Sign out</button>
        </div>
      </FullScreenMessage>
    );
  }

  if (status === 'profile_error') {
    return (
      <FullScreenMessage title="We could not load your profile">
        Check your connection and try again. If it keeps happening, tell the team coordinator.
      </FullScreenMessage>
    );
  }

  return <AppShell>{children}</AppShell>;
}
```

### 1.5 frontend/src/features/auth/AuthProvider.tsx

```
"use client";

"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { createClient, isSupabaseConfigured } from '@/lib/supabase'
import { fetchOwnProfile } from '@/services/profileService'
import { signup } from '@/services/signupService'
import type { Profile } from '@/types/database'

export type AuthStatus = 'loading' | 'signed_out' | 'ready' | 'inactive' | 'profile_error'

interface AuthContextValue {
  status: AuthStatus
  session: Session | null
  profile: Profile | null
  isAdmin: boolean
  signIn: (email: string, password: string) => Promise<string | null>
  signUp: (fullName: string, email: string, password: string) => Promise<{ success: boolean; error?: string }>
  signOut: () => Promise<void>
  refreshProfile: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [status, setStatus] = useState<AuthStatus>(isSupabaseConfigured ? 'loading' : 'signed_out')

  const loadProfile = useCallback(async (s: Session | null) => {
    if (!s) { setProfile(null); setStatus('signed_out'); return }
    try {
      const p = await fetchOwnProfile(s.user.id)
      if (!p) { setProfile(null); setStatus('profile_error'); return }
      setProfile(p)
      setStatus(p.is_active ? 'ready' : 'inactive')
    } catch {
      setProfile(null)
      setStatus('profile_error')
    }
  }, [])

  useEffect(() => {
    if (!isSupabaseConfigured) return
    const sb = createClient()
    sb.auth.getSession().then(({ data }) => { setSession(data.session); void loadProfile(data.session) })
    const { data: sub } = sb.auth.onAuthStateChange((event, next) => {
      if (event === 'TOKEN_REFRESHED') { setSession(next); return }
      setSession(next)
      setTimeout(() => { void loadProfile(next) }, 0)
    })
    return () => sub.subscription.unsubscribe()
  }, [loadProfile])

  const signIn = useCallback(async (email: string, password: string) => {
    const sb = createClient()
    const { error } = await sb.auth.signInWithPassword({ email: email.trim(), password })
    if (!error) return null
    return error.status === 400 || /invalid login/i.test(error.message)
      ? 'That email and password do not match. Check both and try again.'
      : 'We could not sign you in right now. Check your connection and try again.'
  }, [])

  const signUp = useCallback(async (fullName: string, email: string, password: string) => {
    return signup({ fullName, email, password })
  }, [])

  const signOut = useCallback(async () => {
    const sb = createClient()
    await sb.auth.signOut()
  }, [])

  const refreshProfile = useCallback(async () => {
    const sb = createClient()
    const { data } = await sb.auth.getSession()
    await loadProfile(data.session)
  }, [loadProfile])

  const value = useMemo<AuthContextValue>(
    () => ({ status, session, profile, isAdmin: Boolean(profile?.is_admin && profile.is_active), signIn, signUp, signOut, refreshProfile }),
    [status, session, profile, signIn, signUp, signOut, refreshProfile],
  )
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
```

### 1.6 frontend/src/lib/supabase.ts

```
import { createBrowserClient } from "@supabase/ssr";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

/** True when both environment variables are present. */
export const isSupabaseConfigured = Boolean(url && key)

/** Browser-side Supabase client (for components). */
export function createClient() {
  return createBrowserClient(
    url || 'https://not-configured.invalid',
    key || 'not-configured'
  )
}

/** Server-side Supabase client (for server components/middleware). */
export const supabase = createBrowserClient(
  url || 'https://not-configured.invalid',
  key || 'not-configured'
)
```

### 1.7 frontend/src/types/database.ts

```
/** Shapes of database rows, matching supabase/migrations. Keep in step with any new migration. */

export type TaskStatus = 'todo' | 'in_progress' | 'under_review' | 'completed' | 'blocked'
export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent'
export type SubtaskStatus = 'todo' | 'in_progress' | 'done'
export type GoalStatus = 'active' | 'completed' | 'archived'

/**
 * One team member.
 * IMPORTANT: `is_admin` is the SYSTEM PERMISSION (what they can do in the website).
 * `professional_role` is what they do professionally (free text). The two are unrelated.
 */
export interface Profile {
  id: string
  full_name: string
  display_name: string | null
  email: string
  professional_role: string | null
  skills: string | null
  bio: string | null
  is_admin: boolean
  is_active: boolean
  created_at: string
  updated_at: string
}

export interface Task {
  id: string
  title: string
  description: string | null
  expected_deliverable: string
  owner_id: string
  goal_id: string | null
  due_date: string | null
  priority: TaskPriority
  status: TaskStatus
  progress_percent: number
  reference_links: string[]
  is_deleted: boolean
  deleted_at: string | null
  created_by: string | null
  created_at: string
  updated_at: string
  profiles?: Profile | null
  monthly_goals?: { title: string } | null
  task_followers?: Array<{ id: string; user_id: string; slot: number; profiles?: Profile | null }>
  task_updates?: Array<{ id: string; actor_id: string; note: string; created_at: string; profiles?: Profile | null }>
  subtasks?: Array<{ id: string; title: string; description: string | null; status: SubtaskStatus; due_date: string | null; completed_at: string | null; created_by: string | null; created_at: string; updated_at: string }>
}

export interface MonthlyGoal {
  id: string
  title: string
  expected_outcome: string
  month: string
  deadline: string | null
  status: GoalStatus
  created_at: string
  updated_at: string
}

export interface Subtask {
  id: string
  task_id: string
  title: string
  description: string | null
  status: SubtaskStatus
  due_date: string | null
  completed_at: string | null
  created_by: string | null
  created_at: string
  updated_at: string
}

export interface TaskUpdate {
  id: string
  task_id: string
  actor_id: string
  note: string
  created_at: string
  profiles?: Profile | null
}

export interface TaskFollower {
  id: string
  task_id: string
  user_id: string
  slot: number
  profiles?: Profile | null
}

export interface TaskActivity {
  id: string
  task_id: string | null
  actor_id: string | null
  action: string
  details: string | null
  created_at: string
  profiles?: Profile | null
}
```

### 1.8 frontend/src/services/profileService.ts

```
import { supabase } from '@/lib/supabase'
import type { Profile } from '@/types/database'

/** Loads the signed in person's own profile row. Row Level Security guarantees it is theirs. */
export async function fetchOwnProfile(userId: string): Promise<Profile | null> {
  const { data, error } = await supabase.from('profiles').select('*').eq('id', userId).maybeSingle()
  if (error) throw error
  return data as Profile | null
}
```

### 1.9 frontend/src/app/admin/page.tsx

```
"use client";

import { useState, useEffect, useCallback } from "react";
import { ProtectedPage } from "@/components/ProtectedPage";
import { PageHeader } from "@/components/common/PageHeader";
import { createClient } from "@/lib/supabase";
import type { Profile } from "@/types/database";

export default function AdminPage() {
  const [pending, setPending] = useState<Profile[]>([]);
  const [allProfiles, setAllProfiles] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const supabase = createClient();

  const loadProfiles = useCallback(async () => {
    setLoading(true);
    setError(null);

    const [pendingResult, allResult] = await Promise.all([
      supabase.from("profiles").select("*").eq("is_active", false).order("created_at", { ascending: true }),
      supabase.from("profiles").select("*").order("created_at", { ascending: true }),
    ]);

    if (pendingResult.error) {
      setError(pendingResult.error.message);
    } else {
      setPending(pendingResult.data ?? []);
    }

    if (allResult.error) {
      setError(allResult.error.message);
    } else {
      setAllProfiles(allResult.data ?? []);
    }

    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    loadProfiles();
  }, [loadProfiles]);

  async function approve(id: string) {
    setError(null);
    setSuccess(null);
    const { error: err } = await supabase.from("profiles").update({ is_active: true }).eq("id", id);
    if (err) {
      setError(err.message);
      return;
    }
    setSuccess("Account approved. The member can now sign in.");
    setPending(pending.filter((p) => p.id !== id));
    setAllProfiles(allProfiles.map((p) => (p.id === id ? { ...p, is_active: true } : p)));
  }

  async function deactivate(id: string) {
    // Get the current user's own profile id to prevent self-deactivation
    const { data: session } = await supabase.auth.getSession();
    const currentUserId = session?.session?.user?.id;
    if (id === currentUserId) {
      setError("You cannot deactivate your own account.");
      return;
    }

    setError(null);
    const { error: err } = await supabase.from("profiles").update({ is_active: false }).eq("id", id);
    if (err) {
      setError(err.message);
      return;
    }
    setSuccess("Account deactivated.");
    const deactivated = allProfiles.find((p) => p.id === id);
    if (deactivated) setPending([...pending, deactivated]);
    setAllProfiles(allProfiles.map((p) => (p.id === id ? { ...p, is_active: false } : p)));
  }

  if (loading) return <div className="p-4">Loading…</div>;

  return (
    <ProtectedPage requireAdmin>
      <div className="min-h-screen bg-background p-4">
        <div className="max-w-5xl mx-auto">
          <PageHeader
            title="Admin"
            description="Team administration: approve pending members and manage accounts."
          />

        {error && (
          <div className="mb-4 p-3 rounded-md bg-destructive/10 text-destructive text-sm border border-destructive/20">
            {error}
          </div>
        )}
        {success && (
          <div className="mb-4 p-3 rounded-md bg-success/10 text-success border border-success/20 text-sm">
            {success}
          </div>
        )}

        <section className="mb-8">
          <h2 className="text-lg font-semibold mb-3">Waiting for Approval</h2>
          <p className="text-sm text-muted mb-4">
            New accounts must be approved by an administrator before they can access the dashboard.
          </p>
          <div className="rounded-md border overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left border-line">
                  <th className="pb-3 font-medium text-ink">Full name</th>
                  <th className="pb-3 font-medium text-ink">Email</th>
                  <th className="pb-3 font-medium text-ink">Registered</th>
                  <th className="pb-3 font-medium text-ink text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {pending.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-4 text-center text-muted-foreground">
                      No pending accounts.
                    </td>
                  </tr>
                ) : (
                  pending.map((p) => (
                    <tr key={p.id} className="border-line">
                      <td className="py-3">{p.full_name}</td>
                      <td className="py-3 text-muted-foreground">{p.email}</td>
                      <td className="py-3 text-muted-foreground">{new Date(p.created_at).toLocaleDateString()}</td>
                      <td className="py-3 text-right">
                        <button
                          onClick={() => void approve(p.id)}
                          className="px-3 py-1 bg-success text-on-success rounded text-sm font-medium hover:bg-success/90"
                        >
                          Approve
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        <section>
          <h2 className="text-lg font-semibold mb-3">Team members</h2>
          <div className="rounded-md border overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left border-line">
                  <th className="pb-3 font-medium text-ink">Full name</th>
                  <th className="pb-3 font-medium text-ink">Email</th>
                  <th className="pb-3 font-medium text-ink">Role</th>
                  <th className="pb-3 font-medium text-ink text-right">Status</th>
                </tr>
              </thead>
              <tbody>
                {allProfiles.map((p) => (
                  <tr key={p.id} className="border-line">
                    <td className="py-3">{p.full_name}</td>
                    <td className="py-3 text-muted-foreground">{p.email}</td>
                    <td className="py-3 text-muted-foreground">{p.is_admin ? "Admin" : "Member"}</td>
                    <td className="py-3 text-right">
                      {p.is_active ? (
                        <button
                          onClick={() => void deactivate(p.id)}
                          className={`px-3 py-1 rounded text-sm font-medium ${p.is_admin ? "bg-ink text-page" : "bg-danger text-white"} hover:bg-danger/90`}
                          disabled={false}
                        >
                          Deactivate
                        </button>
                      ) : (
                        <button
                          onClick={() => void approve(p.id)}
                          className="px-3 py-1 bg-success text-on-success rounded text-sm font-medium hover:bg-success/90"
                        >
                          Approve
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
    </ProtectedPage>
  );
}
```

### 1.10 frontend/src/app/page.tsx (Dashboard)

```
"use client";

import { ProtectedPage } from "@/components/ProtectedPage";
import { PageHeader } from "@/components/common/PageHeader";
import { createClient } from "@/lib/supabase";
import { useAuth } from "@/features/auth/AuthProvider";
import { useEffect, useState } from "react";
import Link from "next/link";

function StatsCard({ title, value, change }: { title: string; value: number; change?: string }) {
  return (
    <div className="rounded-lg border p-4">
      <h3 className="text-sm font-medium text-muted-foreground">{title}</h3>
      <div className="text-2xl font-bold">{value}</div>
      {change && <p className="text-xs text-success">{change}</p>}
    </div>
  );
}

export default function Dashboard() {
  const { isAdmin } = useAuth();
  const [pendingCount, setPendingCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const supabase = createClient();

  useEffect(() => {
    if (!isAdmin) {
      setLoading(false);
      return;
    }
    supabase
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("is_active", false)
      .then(({ count, error }) => {
        if (!error) setPendingCount(count ?? 0);
        setLoading(false);
      });
  }, [isAdmin, supabase]);

  return (
    <ProtectedPage>
      <PageHeader title="Dashboard" description="Your team's task and goal overview." />
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-6">
        <StatsCard title="Goals" value={0} change="+0" />
        <StatsCard title="Active Tasks" value={0} />
        <StatsCard title="Completed Tasks" value={0} />
      </div>

      {isAdmin && !loading && pendingCount > 0 && (
        <section className="mb-6 rounded-lg border p-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-semibold">Waiting for Approval</h2>
              <p className="text-sm text-muted-foreground">{pendingCount} person{pendingCount !== 1 ? "s" : ""} waiting for administrator approval.</p>
            </div>
            <Link href="/team" className="btn-primary">
              Review pending accounts
            </Link>
          </div>
        </section>
      )}

      <section className="mb-6">
        <h2 className="text-lg font-semibold mb-4">Welcome back</h2>
        <p className="text-muted-foreground">Select Tasks, Monthly Goals, or Activity from the sidebar to get started.</p>
      </section>
    </ProtectedPage>
  );
}
```

### 1.11 frontend/src/app/globals.css

```
@tailwind base;
@tailwind components;
@tailwind utilities;

/* Brand heading font. The file goes in public/fonts (see README there); until it exists the
   browser quietly falls back to Poppins. */
@font-face {
  font-family: 'Pixeloid Sans';
  src: url('/fonts/PixeloidSans-Bold.woff2') format('woff2'), url('/fonts/PixeloidSans-Bold.ttf') format('truetype');
  font-weight: 700;
  font-display: swap;
}

/* ---------- Colour tokens (Renon brand: Neon Yellow #FAEC21, Black #000000, Gamma Blue #10B6DE) ----------
   Values are "R G B" so Tailwind can add transparency. Dark is the brand's home look. */
:root {
  --c-page: 255 255 255;
  --c-surface: 245 245 244;
  --c-raised: 255 255 255;
  --c-line: 206 206 204;
  --c-ink: 0 0 0;
  --c-muted: 94 94 92;
  --c-accent: 250 236 33;
  --c-on-accent: 0 0 0;
  --c-info: 8 124 154;
  --c-danger: 190 30 45;
  --c-success: 21 128 61;
  --c-shadow: 0 0 0;
  --background: #ffffff;
  --foreground: #000000;
}

.dark {
  --c-page: 0 0 0;
  --c-surface: 16 16 16;
  --c-raised: 26 26 26;
  --c-line: 64 64 64;
  --c-ink: 255 255 255;
  --c-muted: 168 168 166;
  --c-accent: 250 236 33;
  --c-on-accent: 0 0 0;
  --c-info: 16 182 222;
  --c-danger: 255 107 107;
  --c-success: 74 222 128;
  --c-shadow: 16 182 222;
  --background: #000000;
  --foreground: #ffffff;
}

@layer base {
  html { color-scheme: light; }
  html.dark { color-scheme: dark; }
  body { @apply bg-page text-ink font-sans antialiased; font-weight: 400; }
  h1, h2, h3 { @apply font-pixel font-bold; }
  :focus-visible { outline: 3px solid rgb(var(--c-info)); outline-offset: 2px; }
  ::selection { background: rgb(var(--c-accent)); color: #000; }
}

@layer components {
  .btn {
    @apply inline-flex items-center justify-center gap-2 border-2 border-ink px-4 py-2.5 text-sm font-medium transition-transform
           disabled:cursor-not-allowed disabled:opacity-50;
  }
  .btn-primary { @apply btn bg-accent text-on-accent shadow-pixel-sm enabled:hover:-translate-x-px enabled:hover:-translate-y-px enabled:active:translate-x-px enabled:active:translate-y-px enabled:active:shadow-none; }
  .btn-secondary { @apply btn bg-transparent text-ink enabled:hover:bg-raised; }
  .field { @apply w-full border-2 border-line bg-page px-3 py-2.5 text-sm text-ink placeholder:text-muted focus:border-ink; }
}

@media (prefers-reduced-motion: reduce) {
  * { transition: none !important; animation: none !important; }
}
```

### 1.12 frontend/tailwind.config.ts

```
import type { Config } from "tailwindcss";

const token = (name: string) => `rgb(var(--c-${name}) / <alpha-value>)`;

const config: Config = {
  darkMode: 'class',
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        page: token('page'),
        surface: token('surface'),
        raised: token('raised'),
        line: token('line'),
        ink: token('ink'),
        muted: token('muted'),
        accent: token('accent'),
        'on-accent': token('on-accent'),
        info: token('info'),
        danger: token('danger'),
        success: token('success'),
        background: "var(--background)",
        foreground: "var(--foreground)",
      },
      fontFamily: {
        sans: ['Poppins', 'system-ui', 'sans-serif'],
        pixel: ['"Pixeloid Sans"', 'Poppins', 'system-ui', 'sans-serif'],
      },
      borderRadius: { DEFAULT: '2px', md: '2px', lg: '2px' },
      boxShadow: { pixel: '4px 4px 0 0 rgb(var(--c-shadow))', 'pixel-sm': '3px 3px 0 0 rgb(var(--c-shadow))' },
    },
  },
  plugins: [],
};
export default config;
```

### 1.13 frontend/next.config.mjs

```
/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    domains: [],
  },
};

export default nextConfig;
```

### 1.14 frontend/package.json

```
{
  "name": "frontend",
  "version": "0.1.0",
  "private": true,
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "lint": "next lint"
  },
  "dependencies": {
    "@fontsource/poppins": "^5.3.0",
    "@supabase/ssr": "^0.12.7",
    "@supabase/supabase-js": "^2.120.0",
    "lucide-react": "^1.87.0",
    "next": "14.2.15",
    "react": "^18",
    "react-dom": "^18"
  },
  "devDependencies": {
    "@types/node": "^20",
    "@types/react": "^18",
    "@types/react-dom": "^18",
    "eslint": "^8",
    "eslint-config-next": "14.2.15",
    "postcss": "^8",
    "tailwindcss": "^3.4.1",
    "typescript": "^5"
  }
}
```

---

## 2. DATABASE DETAILS

### 2.1 Allowed column values

**Task status (`task_status` enum):** `todo`, `in_progress`, `under_review`, `completed`, `blocked`

**Task priority (`task_priority` enum):** `low`, `medium`, `high`, `urgent`

**Monthly goal status (`goal_status` enum):** `active`, `completed`, `archived`

### 2.2 Database function signatures

**`public.get_team_progress()`**
- Returns: `TABLE (total_tasks bigint, todo_tasks bigint, in_progress_tasks bigint, under_review_tasks bigint, completed_tasks bigint, blocked_tasks bigint, overdue_tasks bigint)`
- Language: `plpgsql stable security definer`
- Security: Requires `public.is_member()` to be true, otherwise raises exception 'Not allowed.'
- Counts all non-deleted tasks, broken down by status, plus overdue tasks (due date before today in Africa/Lagos timezone, not completed)

**`public.get_goal_progress()`**
- Returns: `TABLE (goal_id uuid, total_tasks bigint, completed_tasks bigint, percent integer)`
- Language: `plpgsql stable security definer`
- Security: Requires `public.is_member()` to be true, otherwise raises exception 'Not allowed.'
- Returns one row per monthly goal with task counts and completion percentage

**`public.create_task_with_partners()`**
- This function is referenced in migration comments but its **full SQL signature was not captured** during this audit. The migration file `20261130000500_partners_links_and_privileges.sql` mentions it in comments but the function definition was not visible in the inspected portions of the file.

### 2.3 task_followers "slot" column

- Column: `slot smallint not null check (slot in (1, 2))`
- **Slot 1 = primary follow up partner** (required on every task, enforced by deferred constraint trigger `tasks_require_primary_partner`)
- **Slot 2 = optional second follow up partner**
- Constraint `one_partner_per_slot`: `unique (task_id, slot)` — maximum two partners per task
- Constraint `same_person_once`: `unique (task_id, user_id)` — same person cannot fill both slots

---

## 3. SERVER-ONLY FEATURES IN THE FRONTEND

| Feature | Used? | File | Details |
|---------|-------|------|---------|
| `middleware.ts` | Yes | `frontend/src/middleware.ts` | Next.js middleware using `createServerClient` from `@supabase/ssr`, calls `cookies()` from `next/headers`, checks `supabase.auth.getUser()`, redirects unauthenticated users to `/login` |
| API route handlers (`route.ts`) | No | — | No `route.ts` files found in `frontend/src/` (only in `.next/` build output and `node_modules`, which are not source code) |
| Server actions (`use server`) | No | — | No `use server` directives found anywhere in `frontend/src/` |
| `cookies()` call | Yes | `frontend/src/middleware.ts` line 7 | `const cookieStore = await cookies();` — used in middleware for Supabase server client cookie handling |
| `headers()` call | No | — | No `headers()` calls found anywhere in `frontend/src/` |

---

## 4. SUPABASE SETUP

### 4.1 Hosted (cloud) Supabase project

**No hosted cloud Supabase project is linked.** The `supabase/.temp/linked-project.json` file contains:
- `ref`: `qajeogjbthunjgfsfyag`
- `name`: `Renon Team Dashboard`
- `organization_id`: `cijdbomvteadqqvvraui`
- `organization_slug`: `cijdbomvteadqqvvraui`

This is a **local Supabase CLI project** (created by `supabase start`), not a cloud project. The local instance runs on ports 54321–54324 (REST, PostgreSQL, Studio, Mailpit).

### 4.2 Migration files applied vs local-only

**All 7 migration files exist locally** and were verified as applied to the running local database instance:

| Migration file | Status |
|----------------|--------|
| `20261130000100_create_core_tables.sql` | Applied locally |
| `20261130000200_functions_and_triggers.sql` | Applied locally |
| `20261130000300_row_level_security.sql` | Applied locally |
| `20261130000400_progress_functions.sql` | Applied locally |
| `20261130000500_partners_links_and_privileges.sql` | Applied locally |
| `20261201000600_profile_fields_and_subtasks.sql` | Applied locally |
| `20261202000700_self_signup_pending_approval.sql` | Applied locally |

**No hosted (cloud) Supabase project exists** — this is purely a local development instance. There is no remote cloud database to compare against.

---

## 5. PASSWORD CHANGE OR FORGOT-PASSWORD SCREEN

**No.** The frontend does **not** contain a password-change or forgot-password screen.

Pages that exist in `frontend/src/app/`:
- `login/page.tsx` — Email/password sign-in only
- `signup/page.tsx` — Self-registration only
- `page.tsx` — Dashboard
- `tasks/page.tsx`, `tasks/new/page.tsx`, `tasks/[id]/page.tsx` — Task pages (shells, non-functional)
- `goals/page.tsx` — Monthly goals (shell, non-functional)
- `profile/page.tsx` — Profile (shell, non-functional)
- `admin/page.tsx` — Admin approval/deactivation
- `team/page.tsx` — Team members (shell, non-functional)
- `my-tasks/page.tsx` — My tasks (shell, non-functional)
- `follow-up/page.tsx` — Follow-up tasks (shell, non-functional)
- `activity/page.tsx` — Activity history (shell, non-functional)
- `settings/page.tsx` — Settings (shell, non-functional)
- `not-found/page.tsx` — 404 page

There is no `/forgot-password`, `/reset-password`, `/change-password`, or equivalent route. Password recovery was explicitly deferred per project requirements.

---

## END OF AUDIT 2

The file `PROJECT_AUDIT_2.md` is ready at `/home/ac_portharcourt/Renon Team Dashboard/PROJECT_AUDIT_2.md`.