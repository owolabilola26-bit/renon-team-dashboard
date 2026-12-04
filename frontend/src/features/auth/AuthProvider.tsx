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
