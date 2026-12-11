'use client'

import { Moon, Sun } from 'lucide-react'
import { useTheme } from '@/features/theme/ThemeProvider'

export function ThemeToggle({ className = '' }: { className?: string }) {
  const { resolvedTheme, toggleTheme } = useTheme()
  const nextTheme = resolvedTheme === 'dark' ? 'light' : 'dark'

  return (
    <div className={`theme-control ${className}`}>
      <button
        type="button"
        className="theme-trigger"
        aria-label={`Switch to ${nextTheme} theme`}
        title={`Switch to ${nextTheme} theme`}
        onClick={toggleTheme}
      >
        <Sun size={20} aria-hidden className="dark:hidden" />
        <Moon size={20} aria-hidden className="hidden dark:block" />
      </button>
    </div>
  )
}
