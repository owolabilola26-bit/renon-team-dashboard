"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'

export type ThemePreference = 'light' | 'dark' | 'system'
interface ThemeContextValue { preference: ThemePreference; setPreference: (preference: ThemePreference) => void }

const ThemeContext = createContext<ThemeContextValue | null>(null)
const STORAGE_KEY = 'renon-theme'

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [preference, setPreference] = useState<ThemePreference>('system')
  const [initialized, setInitialized] = useState(false)

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY)
      if (saved === 'light' || saved === 'dark' || saved === 'system') setPreference(saved)
    } catch { /* storage may be unavailable */ }
    setInitialized(true)
  }, [])

  useEffect(() => {
    if (!initialized) return
    const root = document.documentElement
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const applyTheme = () => {
      const dark = preference === 'dark' || (preference === 'system' && media.matches)
      root.classList.toggle('dark', dark)
      root.style.colorScheme = dark ? 'dark' : 'light'
    }
    applyTheme()
    if (preference === 'system') media.addEventListener('change', applyTheme)
    try { localStorage.setItem(STORAGE_KEY, preference) } catch { /* storage may be unavailable */ }
    return () => media.removeEventListener('change', applyTheme)
  }, [preference, initialized])

  const updatePreference = useCallback((next: ThemePreference) => setPreference(next), [])
  const value = useMemo(() => ({ preference, setPreference: updatePreference }), [preference, updatePreference])
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext)
  if (!ctx) throw new Error('useTheme must be used inside ThemeProvider')
  return ctx
}
