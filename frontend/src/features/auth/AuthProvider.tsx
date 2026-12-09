"use client";

import { useCallback, useContext, useEffect, useMemo, useState, createContext, type ReactNode } from 'react'
import { fetchOwnProfile } from '@/services/profileService'
import type { Profile } from '@/types/database'

interface Session { user: { id: string; email: string } }

async function authRequest(action: string, values: Record<string, string> = {}): Promise<{ profile: Profile }> {
  const response = await fetch('/api/auth', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action, ...values }) })
  const body = await response.json() as { error?: string; profile: Profile }
  if (!response.ok) throw new Error(body.error || 'Authentication request failed')
  return body
}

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
  const [status, setStatus] = useState<AuthStatus>('loading')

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
    let live = true
    fetch('/api/auth', { cache: 'no-store' }).then((r) => r.json() as Promise<{ profile: Profile | null }>).then(({ profile }) => {
      if (!live) return
      const next = profile ? { user: { id: profile.id, email: profile.email } } : null
      setSession(next)
      void loadProfile(next)
    }).catch(() => { if (live) { setSession(null); setStatus('profile_error') } })
    return () => { live = false }
  }, [loadProfile])

  const signIn = useCallback(async (email: string, password: string) => {
    try {
      const result = await authRequest('signin', { email: email.trim(), password })
      const next = { user: { id: result.profile.id, email: result.profile.email } }
      setSession(next)
      await loadProfile(next)
      return null
    } catch (error) {
      return error instanceof Error ? error.message : 'We could not reach the sign-in service. Check your connection and try again.'
    }
  }, [loadProfile])

  const signUp = useCallback(async (fullName: string, email: string, password: string) => {
    try {
      await authRequest('signup', { fullName, email, password })
      return { success: true }
    } catch (error) {
      return { success: false, error: error instanceof Error ? error.message : 'We could not create your account. Please try again.' }
    }
  }, [])

  const signOut = useCallback(async () => {
    await authRequest('signout')
    setSession(null)
    setProfile(null)
    setStatus('signed_out')
  }, [])

  const refreshProfile = useCallback(async () => {
    const response = await fetch('/api/auth', { cache: 'no-store' })
    const { profile: current } = await response.json() as { profile: Profile | null }
    const next = current ? { user: { id: current.id, email: current.email } } : null
    setSession(next)
    await loadProfile(next)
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
